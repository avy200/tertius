/**
 * proposals.ts — Proposal Lifecycle, Booking Transactions & Daily Sweep
 *
 * Implements the spec's Proposal Lifecycle:
 * 1. Create proposal -> soft holds in Redis + send-only SMS (no names revealed!)
 * 2. Accept -> when all members accept same slot, book in Postgres transaction
 *    (SELECT ... FOR UPDATE + unique constraint), confirm match, generate intros!
 * 3. Other time -> offer next slot (max 2 tries), then prompt to update windows
 * 4. Pass -> release all holds & members back to pool
 * 5. Sweep -> 24h nudge, 48h expiry + slow-responder flag, 24h default cafe SMS
 */

import crypto from "crypto";
import { getDb, schema } from "@/db";
import { eq, inArray } from "drizzle-orm";
import {
  isValidMatchTransition,
  MAX_OTHER_TIME_RETRIES,
} from "@/lib/domain";
import { formatSlot } from "@/lib/time";
import { setSlotHold, releaseSlotHold } from "@/lib/redis";
import { getNotifier } from "@/lib/notifier";
import { buildSignedLink } from "@/lib/auth";
import { generateMatchIntros } from "./intros";
import type { ProposalResponse } from "@/db/schema";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function createProposalForMatch(opts: {
  members: string[];
  trioOrigin: "pair" | "by_design" | "rescue";
  slotsUtc: string[];
  rationale: string;
  rationaleQuotes: Array<{ personId: string; fieldKey: string; quote: string }>;
  runId: string;
}): Promise<{ matchId: string; proposalId: string }> {
  const db = getDb();
  const matchId = `m_${crypto.randomBytes(6).toString("hex")}`;
  const proposalId = `prop_${crypto.randomBytes(6).toString("hex")}`;

  // Shuffle active Herald Square cafes for this match so groups spread across the neighborhood
  const activeCafes = await db.select().from(schema.cafes).where(eq(schema.cafes.active, true));
  const menuOrder = shuffle(activeCafes.map((c) => c.id));

  await db.insert(schema.matches).values({
    id: matchId,
    members: opts.members,
    status: "scheduling",
    trioOrigin: opts.trioOrigin,
    rationale: opts.rationale,
    rationaleQuotes: opts.rationaleQuotes,
    menuOrder,
    createdByRun: opts.runId,
  });

  const responses: Record<string, ProposalResponse> = {};
  for (const pid of opts.members) {
    responses[pid] = { decision: "pending", otherTimeCount: 0 };
  }

  const expiresAt = new Date(Date.now() + 48 * 3600 * 1000);
  await db.insert(schema.proposals).values({
    id: proposalId,
    matchId,
    slotOptionsUtc: opts.slotsUtc,
    currentSlotIndex: 0,
    responses,
    status: "active",
    expiresAt,
  });

  // Place soft holds in Redis on the primary offered slot
  const primarySlot = opts.slotsUtc[0];
  for (const pid of opts.members) {
    await setSlotHold(pid, primarySlot, proposalId, 48 * 3600);
  }

  // Send send-only SMS notifications (rank stays at the door — NO names!)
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

export async function respondToProposal(opts: {
  proposalId: string;
  personId: string;
  action: "accept" | "other_time" | "pass";
}): Promise<{
  status: string;
  confirmed?: boolean;
  matchId: string;
  promptUpdateWindows?: boolean;
  nextSlotLabel?: string;
}> {
  const db = getDb();
  const notifier = getNotifier();

  return await db.transaction(async (tx) => {
    // Row lock on proposal to prevent accept race conditions
    const propRows = await tx
      .select()
      .from(schema.proposals)
      .where(eq(schema.proposals.id, opts.proposalId))
      .for("update");
    const prop = propRows[0];
    if (!prop) throw new Error("Proposal not found");
    if (prop.status !== "active") {
      return { status: prop.status, matchId: prop.matchId };
    }

    const memberIds = Object.keys(prop.responses);
    if (!memberIds.includes(opts.personId)) {
      throw new Error("Person is not part of this proposal");
    }

    const currentSlotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
    const responses = { ...prop.responses };

    // 1. PASS
    if (opts.action === "pass") {
      responses[opts.personId] = {
        ...responses[opts.personId],
        decision: "passed",
        respondedAt: new Date().toISOString(),
      };
      await tx
        .update(schema.proposals)
        .set({ responses, status: "passed", updatedAt: new Date() })
        .where(eq(schema.proposals.id, prop.id));
      await tx
        .update(schema.matches)
        .set({ status: "failed", updatedAt: new Date() })
        .where(eq(schema.matches.id, prop.matchId));

      for (const pid of memberIds) {
        await releaseSlotHold(pid, currentSlotUtc);
      }
      return { status: "passed", matchId: prop.matchId };
    }

    // 2. OTHER TIME
    if (opts.action === "other_time") {
      const nextCount = (responses[opts.personId].otherTimeCount ?? 0) + 1;
      const nextIndex = prop.currentSlotIndex + 1;

      if (nextCount > MAX_OTHER_TIME_RETRIES || nextIndex >= prop.slotOptionsUtc.length) {
        // Exhausted slot options -> ask person to update availability windows
        await tx
          .update(schema.proposals)
          .set({ status: "rescheduling", updatedAt: new Date() })
          .where(eq(schema.proposals.id, prop.id));
        for (const pid of memberIds) {
          await releaseSlotHold(pid, currentSlotUtc);
        }
        return {
          status: "rescheduling",
          matchId: prop.matchId,
          promptUpdateWindows: true,
        };
      }

      // Advance to next slot, reset pending responses, swap soft holds
      const nextSlotUtc = prop.slotOptionsUtc[nextIndex];
      for (const pid of memberIds) {
        await releaseSlotHold(pid, currentSlotUtc);
        await setSlotHold(pid, nextSlotUtc, prop.id, 48 * 3600);
        responses[pid] = {
          decision: "pending",
          otherTimeCount: pid === opts.personId ? nextCount : responses[pid].otherTimeCount,
        };
      }

      await tx
        .update(schema.proposals)
        .set({
          currentSlotIndex: nextIndex,
          responses,
          updatedAt: new Date(),
        })
        .where(eq(schema.proposals.id, prop.id));

      const nextSlotLabel = formatSlot(Date.parse(nextSlotUtc)).labelNy;
      return { status: "active", matchId: prop.matchId, nextSlotLabel };
    }

    // 3. ACCEPT
    responses[opts.personId] = {
      ...responses[opts.personId],
      decision: "accepted",
      selectedSlotUtc: currentSlotUtc,
      respondedAt: new Date().toISOString(),
    };

    const acceptedCount = memberIds.filter(
      (pid) =>
        responses[pid].decision === "accepted" &&
        responses[pid].selectedSlotUtc === currentSlotUtc
    ).length;

    const canConfirm = isValidMatchTransition(
      "scheduling",
      "confirmed",
      memberIds.length,
      acceptedCount
    );

    if (!canConfirm) {
      await tx
        .update(schema.proposals)
        .set({ responses, updatedAt: new Date() })
        .where(eq(schema.proposals.id, prop.id));
      return { status: "active", confirmed: false, matchId: prop.matchId };
    }

    // Unanimous confirmation! Book every member inside this transaction
    const slotDate = new Date(currentSlotUtc);
    const icsUid = `${prop.matchId}@tertius.local`;
    for (const pid of memberIds) {
      await tx.insert(schema.bookings).values({
        matchId: prop.matchId,
        personId: pid,
        slotUtc: slotDate,
        icsUid,
        icsSequence: 1,
      });
      await releaseSlotHold(pid, currentSlotUtc);
    }

    await tx
      .update(schema.proposals)
      .set({ responses, status: "confirmed", updatedAt: new Date() })
      .where(eq(schema.proposals.id, prop.id));

    await tx
      .update(schema.matches)
      .set({ status: "confirmed", updatedAt: new Date() })
      .where(eq(schema.matches.id, prop.matchId));

    // Generate personal intros (post-commit friendly, awaited here for immediate dashboard readiness)
    await generateMatchIntros(prop.matchId);

    // Notify everyone that the match is confirmed with their intro link
    const memberRows = await tx
      .select()
      .from(schema.persons)
      .where(inArray(schema.persons.id, memberIds));
    const slotLabel = formatSlot(slotDate.getTime()).labelNy;
    for (const person of memberRows) {
      const link = buildSignedLink(`/match/${prop.matchId}`, person.id);
      await notifier.sendSms(
        person.id,
        person.phone,
        "match_confirmed",
        `Confirmed! Coffee chat ${slotLabel}. Read your intro & pick a cafe: ${link}`
      );
    }

    return { status: "confirmed", confirmed: true, matchId: prop.matchId };
  });
}

/**
 * Daily/periodic workflow sweep:
 * - 24h nudge for unanswered active proposals
 * - 48h expiry + release holds + slowResponderFlag
 * - 24h-ahead default cafe assignment for confirmed matches without a cafe
 */
export async function sweepProposalTimers(now: Date = new Date()): Promise<{
  nudged: number;
  expired: number;
  defaultedCafes: number;
}> {
  const db = getDb();
  const notifier = getNotifier();
  let nudged = 0;
  let expired = 0;
  let defaultedCafes = 0;

  const activeProps = await db
    .select()
    .from(schema.proposals)
    .where(eq(schema.proposals.status, "active"));

  for (const prop of activeProps) {
    const ageMs = now.getTime() - prop.createdAt.getTime();
    const pendingIds = Object.entries(prop.responses)
      .filter(([, r]) => r.decision === "pending")
      .map(([pid]) => pid);

    if (now >= prop.expiresAt) {
      await db
        .update(schema.proposals)
        .set({ status: "expired", updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));
      await db
        .update(schema.matches)
        .set({ status: "failed", updatedAt: now })
        .where(eq(schema.matches.id, prop.matchId));

      const slotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
      for (const pid of Object.keys(prop.responses)) {
        await releaseSlotHold(pid, slotUtc);
      }
      if (pendingIds.length > 0) {
        await db
          .update(schema.persons)
          .set({ slowResponderFlag: true, updatedAt: now })
          .where(inArray(schema.persons.id, pendingIds));
      }
      expired += 1;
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

  // Default cafe 24h before confirmed chat if nobody has picked yet
  const confirmedMatches = await db
    .select()
    .from(schema.matches)
    .where(eq(schema.matches.status, "confirmed"));

  for (const m of confirmedMatches) {
    if (m.cafeId || m.menuOrder.length === 0) continue;
    const bookingRows = await db
      .select()
      .from(schema.bookings)
      .where(eq(schema.bookings.matchId, m.id))
      .limit(1);
    const b = bookingRows[0];
    if (!b) continue;
    const hoursUntil = (b.slotUtc.getTime() - now.getTime()) / 3600_000;
    if (hoursUntil > 0 && hoursUntil <= 24) {
      const defaultCafeId = m.menuOrder[0];
      await db
        .update(schema.matches)
        .set({ cafeId: defaultCafeId, cafeSetBy: "tertius_default", updatedAt: now })
        .where(eq(schema.matches.id, m.id));
      const cafeRows = await db
        .select()
        .from(schema.cafes)
        .where(eq(schema.cafes.id, defaultCafeId))
        .limit(1);
      const cafe = cafeRows[0];
      if (cafe) {
        const memberRows = await db
          .select()
          .from(schema.persons)
          .where(inArray(schema.persons.id, m.members));
        const slotLabel = formatSlot(b.slotUtc.getTime()).labelNy;
        for (const person of memberRows) {
          const link = buildSignedLink(`/match/${m.id}`, person.id);
          await notifier.sendSms(
            person.id,
            person.phone,
            "cafe_default",
            `Meeting point set for ${slotLabel}: ${cafe.name} (${cafe.address}). Details: ${link}`
          );
        }
      }
      defaultedCafes += 1;
    }
  }

  return { nudged, expired, defaultedCafes };
}
