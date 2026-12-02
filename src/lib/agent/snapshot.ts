/**
 * snapshot.ts — Ordered Whole-Room Snapshot Builder
 *
 * Layout ordered for attention (per System Spec):
 *  1. Changes since the last run
 *  2. People needing action, sorted by wait duration & availability scarcity
 *  3. Everyone else as compact ~150-token cards (stable IDs ONLY — never names!)
 *  4. Tertius's notebook
 */

import crypto from "crypto";
import { getDb, schema } from "@/db";
import { and, desc, eq, gte, isNotNull, ne } from "drizzle-orm";
import { canParticipateInNewProposal } from "@/lib/domain";
import {
  expandFreeSlots,
  summarizeFreeWindows,
  getCurrentNyWeekBounds,
  getLookaheadEnd,
  getNyIsoWeekKey,
  computeWaitingDays,
  CHAT_MS,
  WALK_BUFFER_MS,
  SlotCandidate,
} from "@/lib/time";
import { getCalendarProvider } from "@/lib/google-calendar";
import { getPersonSlotHolds } from "@/lib/redis";

export interface CompactRoomCard {
  id: string; // stable ID e.g. "p_001" — NEVER a name
  team: string;
  seniority: string;
  bio?: string;
  ask: string;
  obsession: string;
  teachable: string;
  matchingBrief?: string;
  tags: string[];
  calendarConnected: boolean;
  freeWindowsSummary: string;
  freeSlotCount: number;
  availabilityBreadth: "scarce" | "moderate" | "open";
  chatsThisWeek: number;
  chatsByWeek: Record<string, number>;
  hasLiveProposal: boolean;
  waitingDays: number;
  slowResponder: boolean;
  pastPartnerIds: string[];
  recentFeedbackSummary: string | null;
}

export interface RoomSnapshot {
  generatedAt: string;
  snapshotHash: string;
  estimatedTokens: number;
  counts: {
    totalActiveApproved: number;
    needingAction: number;
    inLiveProposal: number;
  };
  changesSinceLastRun: string[];
  peopleNeedingAction: CompactRoomCard[];
  otherParticipants: CompactRoomCard[];
  priorPairs: Array<{ memberA: string; memberB: string }>;
  notebook: {
    summary: string | null;
    entries: Array<{ id: number; createdAt: string; entry: string; kind: string }>;
  };
}

export interface FullSnapshotWithSlots {
  snapshot: RoomSnapshot;
  slotsByPerson: Record<string, SlotCandidate[]>;
}

function getField(fields: Array<{ key: string; value: string }>, key: string): string {
  return fields.find((f) => f.key === key)?.value ?? "";
}

export async function buildRoomSnapshot(now: Date = new Date()): Promise<FullSnapshotWithSlots> {
  const db = getDb();

  const [
    allPersons,
    allProfiles,
    allRules,
    allExceptions,
    allCalendarTokens,
    allMatches,
    allProposals,
    allBookings,
    allFeedback,
    recentNotes,
    lastRuns,
  ] = await Promise.all([
    db.select().from(schema.persons),
    db.select().from(schema.profiles).orderBy(desc(schema.profiles.version)),
    db.select().from(schema.availabilityRules),
    db.select().from(schema.availabilityExceptions),
    db
      .select({
        personId: schema.googleCalendarTokens.personId,
        syncStatus: schema.googleCalendarTokens.syncStatus,
      })
      .from(schema.googleCalendarTokens),
    db.select().from(schema.matches),
    db.select().from(schema.proposals),
    db.select().from(schema.bookings).where(gte(schema.bookings.slotUtc, new Date(now.getTime() - 7 * 24 * 3600_000))),
    db.select().from(schema.feedback).orderBy(desc(schema.feedback.createdAt)).limit(50),
    db.select().from(schema.notebookEntries).where(eq(schema.notebookEntries.archived, false)).orderBy(desc(schema.notebookEntries.createdAt)).limit(25),
    db.select().from(schema.agentRuns).orderBy(desc(schema.agentRuns.createdAt)).limit(1),
  ]);

  const connectedCalendarPersons = new Set(
    allCalendarTokens
      .filter((t) => t.syncStatus === "connected")
      .map((t) => t.personId)
  );

  const lastRunAt = lastRuns[0]?.createdAt ?? new Date(0);

  // Latest approved profile per person
  const approvedProfileByPerson = new Map<string, (typeof allProfiles)[number]>();
  for (const prof of allProfiles) {
    if (prof.approvedAt && !approvedProfileByPerson.has(prof.personId)) {
      approvedProfileByPerson.set(prof.personId, prof);
    }
  }

  // Active proposals per person
  const liveProposalPersons = new Set<string>();
  for (const prop of allProposals) {
    if (prop.status === "active" || prop.status === "rescheduling") {
      for (const pid of Object.keys(prop.responses)) {
        liveProposalPersons.add(pid);
      }
    }
  }

  // Prior pairs from confirmed/completed matches
  const priorPairSet = new Set<string>();
  const priorPairs: Array<{ memberA: string; memberB: string }> = [];
  const pastPartnersByPerson = new Map<string, Set<string>>();

  for (const m of allMatches) {
    if (m.status === "confirmed" || m.status === "completed") {
      const members = m.members;
      for (let i = 0; i < members.length; i++) {
        for (let j = i + 1; j < members.length; j++) {
          const [a, b] = [members[i], members[j]].sort();
          const key = `${a}:${b}`;
          if (!priorPairSet.has(key)) {
            priorPairSet.add(key);
            priorPairs.push({ memberA: a, memberB: b });
          }
          if (!pastPartnersByPerson.has(a)) pastPartnersByPerson.set(a, new Set());
          if (!pastPartnersByPerson.has(b)) pastPartnersByPerson.set(b, new Set());
          pastPartnersByPerson.get(a)!.add(b);
          pastPartnersByPerson.get(b)!.add(a);
        }
      }
    }
  }

  // Chats per ISO week in America/New_York (across the full 4-week lookahead)
  const { startMs: nyStartOfWeek, endMs: nyEndOfWeek } = getCurrentNyWeekBounds(now);
  const chatsThisWeekByPerson = new Map<string, number>();
  const chatsByWeekByPerson = new Map<string, Record<string, number>>();
  for (const b of allBookings) {
    const ms = b.slotUtc.getTime();
    if (ms >= nyStartOfWeek && ms <= nyEndOfWeek) {
      chatsThisWeekByPerson.set(b.personId, (chatsThisWeekByPerson.get(b.personId) ?? 0) + 1);
    }
    const weekKey = getNyIsoWeekKey(ms);
    const rec = chatsByWeekByPerson.get(b.personId) ?? {};
    rec[weekKey] = (rec[weekKey] ?? 0) + 1;
    chatsByWeekByPerson.set(b.personId, rec);
  }

  // Changes since last run
  const changesSinceLastRun: string[] = [];
  for (const p of allPersons) {
    const prof = approvedProfileByPerson.get(p.id);
    if (prof?.approvedAt && prof.approvedAt > lastRunAt) {
      changesSinceLastRun.push(`${p.id} approved profile v${prof.version}`);
    }
  }
  for (const prop of allProposals) {
    if (prop.updatedAt > lastRunAt && (prop.status === "passed" || prop.status === "expired")) {
      changesSinceLastRun.push(`Proposal ${prop.id} (${prop.matchId}) ended with status: ${prop.status}`);
    }
  }
  for (const fb of allFeedback) {
    if (fb.createdAt > lastRunAt) {
      changesSinceLastRun.push(
        `Feedback on ${fb.matchId} from ${fb.personId ?? "anonymous"}: spark=${fb.spark}/5${fb.whoElse.length ? `, who_else=[${fb.whoElse.join(",")}]` : ""}`
      );
    }
  }

  // Fetch live Google Calendar free/busy in parallel for active approved participants
  const eligiblePersons = allPersons.filter(
    (p) => p.status === "active" && p.optedIn && approvedProfileByPerson.has(p.id)
  );
  const lookaheadEndDate = getLookaheadEnd(now).toJSDate();
  const calProvider = getCalendarProvider();
  const calendarBusyByPerson = new Map<string, Array<{ startMs: number; endMs: number }>>();
  await Promise.all(
    eligiblePersons
      .filter((p) => connectedCalendarPersons.has(p.id))
      .map(async (p) => {
        try {
          const busy = await calProvider.getFreeBusy(p.id, now, lookaheadEndDate);
          if (busy) {
            calendarBusyByPerson.set(p.id, busy);
          }
        } catch {
          // Graceful degradation: fall back to manual rules if Google API transiently fails
        }
      })
  );

  // Build cards & expanded free slots for active, opted-in, profile-approved persons
  const slotsByPerson: Record<string, SlotCandidate[]> = {};
  const needingAction: CompactRoomCard[] = [];
  const otherParticipants: CompactRoomCard[] = [];

  for (const p of eligiblePersons) {
    const prof = approvedProfileByPerson.get(p.id)!;

    const rules = allRules.filter((r) => r.personId === p.id);
    const exceptions = allExceptions.filter((e) => e.personId === p.id);
    const personBookings = allBookings
      .filter((b) => b.personId === p.id)
      .map((b) => ({ startMs: b.slotUtc.getTime(), endMs: b.slotUtc.getTime() + CHAT_MS }));
    const heldSlotStrs = await getPersonSlotHolds(p.id);
    const heldIntervals = heldSlotStrs.map((iso) => {
      const startMs = Date.parse(iso);
      return { startMs, endMs: startMs + CHAT_MS };
    });

    const calendarConnected = calendarBusyByPerson.has(p.id);
    const chatsByWeek = chatsByWeekByPerson.get(p.id) ?? {};
    const rawCalendarBusy = calendarBusyByPerson.get(p.id);
    let freeSlots = expandFreeSlots(
      rules,
      exceptions,
      [...personBookings, ...heldIntervals],
      now,
      {
        calendarBusy: rawCalendarBusy,
        walkBufferMs: WALK_BUFFER_MS,
        chatsByWeek,
        useDefaultHoursWhenEmpty: calendarConnected,
      }
    );

    // Graceful calendar fallback: Workspace calendars often carry all-day "In Office" /
    // "On-call" busy banners (>= 8h) that wipe out the entire 4-week horizon. If a
    // connected calendar yields 0 slots, first ignore >= 8h all-day banners while keeping
    // real meetings intact; if still 0 and explicit manual windows exist, honor those.
    if (calendarConnected && freeSlots.length === 0 && rawCalendarBusy && rawCalendarBusy.length > 0) {
      const meetingOnlyBusy = rawCalendarBusy.filter((b) => b.endMs - b.startMs < 8 * 3600_000);
      freeSlots = expandFreeSlots(
        rules,
        exceptions,
        [...personBookings, ...heldIntervals],
        now,
        {
          calendarBusy: meetingOnlyBusy,
          walkBufferMs: WALK_BUFFER_MS,
          chatsByWeek,
          useDefaultHoursWhenEmpty: calendarConnected,
        }
      );
      if (freeSlots.length === 0 && rules.length > 0) {
        freeSlots = expandFreeSlots(
          rules,
          exceptions,
          [...personBookings, ...heldIntervals],
          now,
          {
            walkBufferMs: WALK_BUFFER_MS,
            chatsByWeek,
          }
        );
      }
    }
    slotsByPerson[p.id] = freeSlots;

    const breadth: "scarce" | "moderate" | "open" =
      freeSlots.length <= 4 ? "scarce" : freeSlots.length <= 16 ? "moderate" : "open";
    const chatsThisWeek = chatsThisWeekByPerson.get(p.id) ?? 0;
    const hasLiveProposal = liveProposalPersons.has(p.id);
    const waitingDays = computeWaitingDays(p.waitingSince ?? p.createdAt, now);

    const latestFb = allFeedback.find((f) => f.personId === p.id);
    const recentFeedbackSummary = latestFb
      ? `last spark ${latestFb.spark}/5${latestFb.whoElse.length ? `; suggested ${latestFb.whoElse.join(", ")}` : ""}`
      : null;

    const card: CompactRoomCard = {
      id: p.id,
      team: p.team,
      seniority: p.seniority,
      bio: prof.bio,
      ask: getField(prof.fields, "ask"),
      obsession: getField(prof.fields, "obsession"),
      teachable: getField(prof.fields, "teachable"),
      ...(getField(prof.fields, "matching_brief")
        ? { matchingBrief: getField(prof.fields, "matching_brief") }
        : {}),
      tags: prof.tags ?? [],
      calendarConnected,
      freeWindowsSummary: summarizeFreeWindows(freeSlots),
      freeSlotCount: freeSlots.length,
      availabilityBreadth: breadth,
      chatsThisWeek,
      chatsByWeek,
      hasLiveProposal,
      waitingDays,
      slowResponder: p.slowResponderFlag,
      pastPartnerIds: Array.from(pastPartnersByPerson.get(p.id) ?? []),
      recentFeedbackSummary,
    };

    // Eligible for a new proposal if no live proposal AND either under this week's cap
    // OR has open slots in a future week within the 4-week horizon (already cap-filtered).
    const canBookNowOrFuture =
      !hasLiveProposal &&
      (canParticipateInNewProposal(0, chatsThisWeek) || freeSlots.length > 0);
    if (canBookNowOrFuture) {
      needingAction.push(card);
    } else {
      otherParticipants.push(card);
    }
  }

  // Sort people needing action by: longest wait first, then scarcest availability first
  needingAction.sort((a, b) => {
    if (b.waitingDays !== a.waitingDays) return b.waitingDays - a.waitingDays;
    return a.freeSlotCount - b.freeSlotCount;
  });

  const summaryNote = recentNotes.find((n) => n.kind === "summary")?.entry ?? null;
  const entries = recentNotes
    .filter((n) => n.kind !== "summary")
    .reverse()
    .map((n) => ({
      id: n.id,
      createdAt: n.createdAt.toISOString(),
      entry: n.entry,
      kind: n.kind,
    }));

  const payloadWithoutHash = {
    changesSinceLastRun,
    peopleNeedingAction: needingAction,
    otherParticipants,
    priorPairs,
    notebook: { summary: summaryNote, entries },
  };
  const serialized = JSON.stringify(payloadWithoutHash);
  const snapshotHash = crypto.createHash("sha256").update(serialized).digest("hex").slice(0, 16);

  const snapshot: RoomSnapshot = {
    generatedAt: now.toISOString(),
    snapshotHash,
    estimatedTokens: Math.ceil(serialized.length / 4),
    counts: {
      totalActiveApproved: needingAction.length + otherParticipants.length,
      needingAction: needingAction.length,
      inLiveProposal: liveProposalPersons.size,
    },
    ...payloadWithoutHash,
  };

  return { snapshot, slotsByPerson };
}

/**
 * Returns an anonymized, aggregate list of broad topic tags currently alive in the room
 * (excluding `excludePersonId`). Strictly zero names, teams, profiles, or `matching_only` data.
 */
export async function getAnonymizedRoomThemes(
  excludePersonId: string,
  limit = 15
): Promise<string[]> {
  const db = getDb();
  const rows = await db
    .select({
      personId: schema.profiles.personId,
      tags: schema.profiles.tags,
    })
    .from(schema.profiles)
    .innerJoin(schema.persons, eq(schema.profiles.personId, schema.persons.id))
    .where(
      and(
        ne(schema.profiles.personId, excludePersonId),
        isNotNull(schema.profiles.approvedAt),
        eq(schema.persons.status, "active"),
        eq(schema.persons.optedIn, true)
      )
    )
    .orderBy(desc(schema.profiles.version));

  const seenPersons = new Set<string>();
  const themes = new Set<string>();
  for (const row of rows) {
    if (seenPersons.has(row.personId)) continue;
    seenPersons.add(row.personId);
    for (const tag of row.tags ?? []) {
      const clean = tag.trim().toLowerCase();
      if (clean && clean !== "coffee-chats") themes.add(clean);
      if (themes.size >= limit) return Array.from(themes);
    }
  }
  return Array.from(themes);
}
