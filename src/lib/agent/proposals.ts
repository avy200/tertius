/**
 * proposals.ts — Proposal Lifecycle, Booking Concurrency & Timer Sweep (DP5)
 *
 * Strictly owns proposal/booking state transitions and timer sweeps.
 * - Zero LLM / HTTP / Redis side effects inside Postgres `db.transaction()`.
 * - Enforces `hasNoOverlappingBooking` (locking `persons` in sorted ID order)
 *   and `isValidMatchTransition` on every state transition.
 * - Zero imports of `intros.ts` or `cafes.ts` (breaks DP5 <-> DP6 cycle).
 */

import crypto from "crypto";
import { getDb, schema } from "@/db";
import { asc, eq, inArray, sql } from "drizzle-orm";
import {
  canCancelConfirmedMatch,
  canExpireProposal,
  canParticipateInNewProposal,
  canRescueIntoConfirmedPair,
  canRespondToProposal,
  hasNoOverlappingBooking,
  isValidMatchTransition,
  MAX_OTHER_TIME_RETRIES,
  nextIcsSequence,
  padBusyIntervals,
} from "@/lib/domain";
import { CHAT_MS, formatSlot, getNyIsoWeekKey, WALK_BUFFER_MS } from "@/lib/time";
import { setSlotHold, releaseSlotHold } from "@/lib/redis";
import { getNotifier } from "@/lib/notifier";
import { buildSignedLink } from "@/lib/auth";
import type { ProposalResponse } from "@/db/schema";

export async function createProposalForMatch(opts: {
  members: string[];
  trioOrigin: "pair" | "by_design" | "rescue";
  slotsUtc: string[];
  rationale: string;
  rationaleQuotes: Array<{ personId: string; fieldKey: string; quote: string }>;
  runId: string;
  menuOrder?: string[];
  expiresAt?: Date;
}): Promise<{ matchId: string; proposalId: string }> {
  const db = getDb();
  const matchId = `m_${crypto.randomBytes(6).toString("hex")}`;
  const proposalId = `prop_${crypto.randomBytes(6).toString("hex")}`;

  const responses: Record<string, ProposalResponse> = {};
  for (const pid of opts.members) {
    responses[pid] = { decision: "pending", otherTimeCount: 0 };
  }

  const defaultExpiryMs = Date.now() + 48 * 3600 * 1000;
  const primarySlotMs = opts.slotsUtc[0] ? Date.parse(opts.slotsUtc[0]) : NaN;
  const clampedDefaultMs =
    Number.isFinite(primarySlotMs) && primarySlotMs < defaultExpiryMs
      ? primarySlotMs
      : defaultExpiryMs;
  const expiresAt = opts.expiresAt ?? new Date(clampedDefaultMs);
  const sortedMembers = [...opts.members].sort();

  await db.transaction(async (tx) => {
    // Lock member rows in sorted ID order to serialize concurrent proposal creation (Invariant 2)
    await tx
      .select({ id: schema.persons.id })
      .from(schema.persons)
      .where(inArray(schema.persons.id, sortedMembers))
      .orderBy(asc(schema.persons.id))
      .for("update");

    const activeProps = await tx
      .select({ id: schema.proposals.id, responses: schema.proposals.responses })
      .from(schema.proposals)
      .where(inArray(schema.proposals.status, ["active", "rescheduling"]));

    for (const prop of activeProps) {
      const propMembers = Object.keys(prop.responses);
      const conflict = opts.members.find((m) => propMembers.includes(m));
      if (conflict) {
        throw new Error(`Member ${conflict} already has an active proposal (${prop.id})`);
      }
    }

    await tx.insert(schema.matches).values({
      id: matchId,
      members: opts.members,
      status: "scheduling",
      trioOrigin: opts.trioOrigin,
      rationale: opts.rationale,
      rationaleQuotes: opts.rationaleQuotes,
      menuOrder: opts.menuOrder ?? [],
      createdByRun: opts.runId,
    });

    await tx.insert(schema.proposals).values({
      id: proposalId,
      matchId,
      slotOptionsUtc: opts.slotsUtc,
      currentSlotIndex: 0,
      responses,
      status: "active",
      expiresAt,
    });
  });

  // Post-commit external side effects (Redis soft holds + rank-at-the-door SMS)
  const primarySlot = opts.slotsUtc[0];
  const holdTtlSeconds = Math.max(60, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
  for (const pid of opts.members) {
    await setSlotHold(pid, primarySlot, proposalId, holdTtlSeconds);
  }

  const memberRows = await db
    .select()
    .from(schema.persons)
    .where(inArray(schema.persons.id, opts.members));
  const slotLabel = formatSlot(Date.parse(primarySlot)).labelNy;
  const notifier = getNotifier();

  for (const person of memberRows) {
    const link = buildSignedLink(`/proposal/${proposalId}`, person.id);
    await notifier.sendSms(
      person.id,
      person.phone,
      "proposal_created",
      `Tertius found you a match, ${slotLabel}, 45 min. Accept or pick another time: ${link}`
    );
  }

  return { matchId, proposalId };
}

export interface RespondResult {
  status: string;
  confirmed?: boolean;
  matchId: string;
  memberIds?: string[];
  slotUtc?: string;
  promptUpdateWindows?: boolean;
  nextSlotLabel?: string;
}

export async function respondToProposal(opts: {
  proposalId: string;
  personId: string;
  action: "accept" | "other_time" | "pass";
}): Promise<RespondResult> {
  const db = getDb();

  // Track post-commit Redis operations outside the Postgres transaction
  const holdsToRelease: Array<{ personId: string; slotUtc: string }> = [];
  const holdsToSet: Array<{ personId: string; slotUtc: string; proposalId: string }> = [];

  const result = await db.transaction(async (tx): Promise<RespondResult> => {
    const propRows = await tx
      .select()
      .from(schema.proposals)
      .where(eq(schema.proposals.id, opts.proposalId))
      .for("update");
    const prop = propRows[0];
    if (!prop) throw new Error("Proposal not found");
    const now = new Date();
    if (!canRespondToProposal(prop.status, now.getTime(), prop.expiresAt.getTime())) {
      return {
        status: prop.status === "active" ? "expired" : prop.status,
        matchId: prop.matchId,
      };
    }

    const memberIds = Object.keys(prop.responses).sort();
    if (!memberIds.includes(opts.personId)) {
      throw new Error("Person is not part of this proposal");
    }

    const [matchRow] = await tx
      .select({
        status: schema.matches.status,
        cafeId: schema.matches.cafeId,
        menuOrder: schema.matches.menuOrder,
      })
      .from(schema.matches)
      .where(eq(schema.matches.id, prop.matchId))
      .for("update");
    if (!matchRow) {
      throw new Error("Associated match not found");
    }
    const currentMatchStatus = matchRow.status;

    const currentSlotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
    const responses = { ...prop.responses };

    // Timely response clears slowResponderFlag
    await tx
      .update(schema.persons)
      .set({ slowResponderFlag: false, updatedAt: now })
      .where(eq(schema.persons.id, opts.personId));

    // 1. PASS
    if (opts.action === "pass") {
      if (!isValidMatchTransition(currentMatchStatus, "failed", memberIds.length, 0)) {
        throw new Error(`Invalid match transition from ${currentMatchStatus} to failed`);
      }
      responses[opts.personId] = {
        ...responses[opts.personId],
        decision: "passed",
        respondedAt: now.toISOString(),
      };
      await tx
        .update(schema.proposals)
        .set({ responses, status: "passed", updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));
      await tx
        .update(schema.matches)
        .set({ status: "failed", updatedAt: now })
        .where(eq(schema.matches.id, prop.matchId));

      for (const pid of memberIds) {
        holdsToRelease.push({ personId: pid, slotUtc: currentSlotUtc });
      }
      return { status: "passed", matchId: prop.matchId };
    }

    // 2. OTHER TIME
    if (opts.action === "other_time") {
      const nextCount = (responses[opts.personId].otherTimeCount ?? 0) + 1;
      const nextIndex = prop.currentSlotIndex + 1;

      if (nextCount > MAX_OTHER_TIME_RETRIES || nextIndex >= prop.slotOptionsUtc.length) {
        // Exhausted retries -> cleanly expire proposal & fail match (no permanent starvation wedge!)
        if (!isValidMatchTransition(currentMatchStatus, "failed", memberIds.length, 0)) {
          throw new Error(`Invalid match transition from ${currentMatchStatus} to failed`);
        }
        await tx
          .update(schema.proposals)
          .set({ status: "expired", updatedAt: now })
          .where(eq(schema.proposals.id, prop.id));
        await tx
          .update(schema.matches)
          .set({ status: "failed", updatedAt: now })
          .where(eq(schema.matches.id, prop.matchId));
        for (const pid of memberIds) {
          holdsToRelease.push({ personId: pid, slotUtc: currentSlotUtc });
        }
        return {
          status: "expired",
          matchId: prop.matchId,
          promptUpdateWindows: true,
        };
      }

      const nextSlotUtc = prop.slotOptionsUtc[nextIndex];
      for (const pid of memberIds) {
        holdsToRelease.push({ personId: pid, slotUtc: currentSlotUtc });
        holdsToSet.push({ personId: pid, slotUtc: nextSlotUtc, proposalId: prop.id });
        responses[pid] = {
          decision: "pending",
          otherTimeCount: pid === opts.personId ? nextCount : responses[pid].otherTimeCount,
        };
      }

      await tx
        .update(schema.proposals)
        .set({ currentSlotIndex: nextIndex, responses, updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));

      return {
        status: "active",
        matchId: prop.matchId,
        nextSlotLabel: formatSlot(Date.parse(nextSlotUtc)).labelNy,
      };
    }

    // 3. ACCEPT
    responses[opts.personId] = {
      ...responses[opts.personId],
      decision: "accepted",
      selectedSlotUtc: currentSlotUtc,
      respondedAt: now.toISOString(),
    };

    const acceptedCount = memberIds.filter(
      (pid) =>
        responses[pid].decision === "accepted" &&
        responses[pid].selectedSlotUtc === currentSlotUtc
    ).length;

    const canConfirm = isValidMatchTransition(
      currentMatchStatus,
      "confirmed",
      memberIds.length,
      acceptedCount
    );

    if (!canConfirm) {
      await tx
        .update(schema.proposals)
        .set({ responses, updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));
      return { status: "active", confirmed: false, matchId: prop.matchId };
    }

    // Lock all member person rows in sorted ID order to serialize cross-proposal bookings
    await tx
      .select({ id: schema.persons.id })
      .from(schema.persons)
      .where(inArray(schema.persons.id, memberIds))
      .orderBy(asc(schema.persons.id))
      .for("update");

    // Invariant 3: Verify ZERO overlapping bookings (including 15-min walk buffer) for any member
    const slotDate = new Date(currentSlotUtc);
    const slotStartMs = slotDate.getTime();
    const slotEndMs = slotStartMs + CHAT_MS;
    const existingBookings = await tx
      .select()
      .from(schema.bookings)
      .where(inArray(schema.bookings.personId, memberIds));

    for (const pid of memberIds) {
      const personIntervals = padBusyIntervals(
        existingBookings
          .filter((b) => b.personId === pid)
          .map((b) => ({ startMs: b.slotUtc.getTime(), endMs: b.slotUtc.getTime() + CHAT_MS })),
        WALK_BUFFER_MS
      );
      if (!hasNoOverlappingBooking(slotStartMs, slotEndMs, personIntervals)) {
        throw new Error(`Overlapping booking conflict (including walk buffer) detected for ${pid}`);
      }
    }

    const icsUid = `${prop.matchId}@tertius.local`;
    for (const pid of memberIds) {
      await tx.insert(schema.bookings).values({
        matchId: prop.matchId,
        personId: pid,
        slotUtc: slotDate,
        icsUid,
        icsSequence: 1,
      });
      holdsToRelease.push({ personId: pid, slotUtc: currentSlotUtc });
    }

    // Reset waitingSince on match confirmation so newer scarce users aren't starved
    await tx
      .update(schema.persons)
      .set({ waitingSince: now, updatedAt: now })
      .where(inArray(schema.persons.id, memberIds));

    await tx
      .update(schema.proposals)
      .set({ responses, status: "confirmed", updatedAt: now })
      .where(eq(schema.proposals.id, prop.id));

    const autoCafeId =
      matchRow.cafeId ?? (matchRow.menuOrder && matchRow.menuOrder.length > 0 ? matchRow.menuOrder[0] : null);

    await tx
      .update(schema.matches)
      .set({
        status: "confirmed",
        ...(autoCafeId && !matchRow.cafeId
          ? { cafeId: autoCafeId, cafeSetBy: "tertius_default" }
          : {}),
        updatedAt: now,
      })
      .where(eq(schema.matches.id, prop.matchId));

    return {
      status: "confirmed",
      confirmed: true,
      matchId: prop.matchId,
      memberIds,
      slotUtc: currentSlotUtc,
    };
  });

  // Post-commit Redis hold updates (safe on rollback!)
  for (const h of holdsToRelease) {
    await releaseSlotHold(h.personId, h.slotUtc);
  }
  for (const h of holdsToSet) {
    await setSlotHold(h.personId, h.slotUtc, h.proposalId, 48 * 3600);
  }

  return result;
}

/**
 * Periodic proposal timer sweep: 24h nudge + 48h expiry & slowResponderFlag.
 * (Cafe 24h-default sweep lives separately in `src/lib/agent/cafes.ts`.)
 */
export async function sweepProposalTimers(now: Date = new Date()): Promise<{
  nudged: number;
  expired: number;
}> {
  const db = getDb();
  const notifier = getNotifier();
  let nudged = 0;
  let expired = 0;

  const activeProps = await db
    .select()
    .from(schema.proposals)
    .where(eq(schema.proposals.status, "active"));

  for (const prop of activeProps) {
    const ageMs = now.getTime() - prop.createdAt.getTime();
    const memberIds = Object.keys(prop.responses);
    const pendingIds = Object.entries(prop.responses)
      .filter(([, r]) => r.decision === "pending")
      .map(([pid]) => pid);

    if (canExpireProposal(prop.status, now.getTime(), prop.expiresAt.getTime())) {
      const didExpire = await db.transaction(async (tx) => {
        const [freshProp] = await tx
          .select()
          .from(schema.proposals)
          .where(eq(schema.proposals.id, prop.id))
          .for("update");
        if (
          !freshProp ||
          !canExpireProposal(freshProp.status, now.getTime(), freshProp.expiresAt.getTime())
        ) {
          return false;
        }
        const [freshMatch] = await tx
          .select({ status: schema.matches.status })
          .from(schema.matches)
          .where(eq(schema.matches.id, freshProp.matchId))
          .for("update");
        if (
          !freshMatch ||
          !isValidMatchTransition(freshMatch.status, "failed", memberIds.length, 0)
        ) {
          return false;
        }
        const freshPendingIds = Object.entries(freshProp.responses)
          .filter(([, r]) => r.decision === "pending")
          .map(([pid]) => pid);
        await tx
          .update(schema.proposals)
          .set({ status: "expired", updatedAt: now })
          .where(eq(schema.proposals.id, freshProp.id));
        await tx
          .update(schema.matches)
          .set({ status: "failed", updatedAt: now })
          .where(eq(schema.matches.id, freshProp.matchId));
        if (freshPendingIds.length > 0) {
          await tx
            .update(schema.persons)
            .set({ slowResponderFlag: true, updatedAt: now })
            .where(inArray(schema.persons.id, freshPendingIds));
        }
        return true;
      });
      if (didExpire) {
        const slotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
        for (const pid of memberIds) {
          await releaseSlotHold(pid, slotUtc);
        }
        expired += 1;
      }
    } else if (ageMs >= 24 * 3600_000 && !prop.nudgeSentAt && pendingIds.length > 0) {
      const pendingPersons = await db
        .select()
        .from(schema.persons)
        .where(inArray(schema.persons.id, pendingIds));
      const slotLabel = formatSlot(Date.parse(prop.slotOptionsUtc[prop.currentSlotIndex])).labelNy;
      for (const person of pendingPersons) {
        const link = buildSignedLink(`/proposal/${prop.id}`, person.id);
        await notifier.sendSms(
          person.id,
          person.phone,
          "proposal_nudge_24h",
          `Quick nudge: still up for your ${slotLabel} coffee match? ${link}`
        );
      }
      await db
        .update(schema.proposals)
        .set({ nudgeSentAt: now, updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));
      nudged += 1;
    }
  }

  return { nudged, expired };
}

export interface CancelMatchResult {
  matchId: string;
  slotUtc: string | null;
  stoodUpMemberIds: string[];
}

/**
 * Cancels a confirmed match atomically (confirmed -> failed), removes its bookings,
 * and returns the stood-up member IDs + original slotUtc for post-commit rescue.
 */
export async function cancelConfirmedMatch(
  matchId: string,
  cancelledByPersonId: string
): Promise<CancelMatchResult> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const matchRows = await tx
      .select()
      .from(schema.matches)
      .where(eq(schema.matches.id, matchId))
      .for("update");
    const match = matchRows[0];
    if (!match) throw new Error("Match not found");
    if (!match.members.includes(cancelledByPersonId)) {
      throw new Error("You are not part of this match");
    }
    if (match.status !== "confirmed") {
      throw new Error("Only confirmed chats can be cancelled");
    }
    if (!isValidMatchTransition("confirmed", "failed", match.members.length, match.members.length)) {
      throw new Error("Invalid match transition");
    }

    const bookingRows = await tx
      .select()
      .from(schema.bookings)
      .where(eq(schema.bookings.matchId, matchId));
    const slotUtc = bookingRows[0]?.slotUtc.toISOString() ?? null;
    const now = new Date();
    if (!slotUtc || !canCancelConfirmedMatch(match.status, now.getTime(), Date.parse(slotUtc))) {
      throw new Error("Past coffee chats cannot be cancelled");
    }
    await tx
      .update(schema.matches)
      .set({ status: "failed", updatedAt: now })
      .where(eq(schema.matches.id, matchId));

    await tx.delete(schema.bookings).where(eq(schema.bookings.matchId, matchId));

    return {
      matchId,
      slotUtc,
      stoodUpMemberIds: match.members.filter((id) => id !== cancelledByPersonId),
    };
  });
}

/**
 * Folds a stood-up person into an existing confirmed pair at the exact same slot
 * (`trioOrigin = "rescue"`), locking all 3 persons in sorted order and checking Invariant 3.
 */
export async function addRescueMemberToConfirmedPair(opts: {
  existingMatchId: string;
  rescuePersonId: string;
  slotUtc: string;
}): Promise<{ matchId: string; members: string[]; cafeId: string | null }> {
  const db = getDb();
  return db.transaction(async (tx) => {
    const matchRows = await tx
      .select()
      .from(schema.matches)
      .where(eq(schema.matches.id, opts.existingMatchId))
      .for("update");
    const match = matchRows[0];
    if (!match || match.status !== "confirmed") {
      throw new Error("Target match is no longer confirmed");
    }
    if (match.members.length !== 2 || match.members.includes(opts.rescuePersonId)) {
      throw new Error("Target match cannot accept a rescue member");
    }

    const updatedMembers = [...match.members, opts.rescuePersonId].sort();
    const lockedPersons = await tx
      .select({
        id: schema.persons.id,
        status: schema.persons.status,
        optedIn: schema.persons.optedIn,
      })
      .from(schema.persons)
      .where(inArray(schema.persons.id, updatedMembers))
      .orderBy(asc(schema.persons.id))
      .for("update");
    const rescuePerson = lockedPersons.find((p) => p.id === opts.rescuePersonId);
    if (!rescuePerson || rescuePerson.status !== "active" || !rescuePerson.optedIn) {
      throw new Error("Rescue member is not active and opted in");
    }

    const matchBookings = await tx
      .select()
      .from(schema.bookings)
      .where(eq(schema.bookings.matchId, opts.existingMatchId));
    const targetBooking = matchBookings[0];
    const slotDate = new Date(opts.slotUtc);
    const slotStartMs = slotDate.getTime();
    if (
      !targetBooking ||
      !canRescueIntoConfirmedPair(
        match.status,
        match.members.length,
        targetBooking.slotUtc.getTime(),
        slotStartMs,
        rescuePerson.status,
        rescuePerson.optedIn,
        match.members.includes(opts.rescuePersonId)
      )
    ) {
      throw new Error("Target match cannot accept this rescue member for the requested slot");
    }

    const slotEndMs = slotStartMs + CHAT_MS;
    const [existingBookings, activePropsForRescue] = await Promise.all([
      tx
        .select()
        .from(schema.bookings)
        .where(eq(schema.bookings.personId, opts.rescuePersonId)),
      tx
        .select({ responses: schema.proposals.responses })
        .from(schema.proposals)
        .where(eq(schema.proposals.status, "active")),
    ]);

    // Invariant 2: Rescue member must respect weekly chat cap and have zero active proposals elsewhere
    const targetWeekKey = getNyIsoWeekKey(slotStartMs);
    const chatsInTargetWeek = existingBookings.filter(
      (b) => getNyIsoWeekKey(b.slotUtc.getTime()) === targetWeekKey
    ).length;
    const liveProposalCount = activePropsForRescue.filter((p) =>
      Object.prototype.hasOwnProperty.call(p.responses, opts.rescuePersonId)
    ).length;
    if (!canParticipateInNewProposal(liveProposalCount, chatsInTargetWeek)) {
      throw new Error("Rescue member already has a live proposal or hit the weekly chat cap");
    }

    const personIntervals = padBusyIntervals(
      existingBookings.map((b) => ({
        startMs: b.slotUtc.getTime(),
        endMs: b.slotUtc.getTime() + CHAT_MS,
      })),
      WALK_BUFFER_MS
    );
    if (!hasNoOverlappingBooking(slotStartMs, slotEndMs, personIntervals)) {
      throw new Error("Overlapping booking conflict (including walk buffer) for rescue member");
    }

    const now = new Date();
    await tx
      .update(schema.matches)
      .set({
        members: updatedMembers,
        trioOrigin: "rescue",
        updatedAt: now,
      })
      .where(eq(schema.matches.id, opts.existingMatchId));

    const nextSeq = nextIcsSequence(Math.max(...matchBookings.map((b) => b.icsSequence)));
    await tx
      .update(schema.bookings)
      .set({ icsSequence: sql`${schema.bookings.icsSequence} + 1` })
      .where(eq(schema.bookings.matchId, opts.existingMatchId));

    await tx.insert(schema.bookings).values({
      matchId: opts.existingMatchId,
      personId: opts.rescuePersonId,
      slotUtc: slotDate,
      icsUid: targetBooking.icsUid,
      icsSequence: nextSeq,
    });

    await tx
      .update(schema.persons)
      .set({ waitingSince: now, updatedAt: now })
      .where(eq(schema.persons.id, opts.rescuePersonId));

    return {
      matchId: opts.existingMatchId,
      members: updatedMembers,
      cafeId: match.cafeId,
    };
  });
}
