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
import { desc, eq, gte } from "drizzle-orm";
import { expandFreeSlots, summarizeFreeWindows, SlotCandidate } from "@/lib/time";
import { getPersonSlotHolds } from "@/lib/redis";
import { CHAT_MS } from "@/lib/time";
import { DateTime } from "luxon";

export interface CompactRoomCard {
  id: string; // stable ID e.g. "p_001" — NEVER a name
  team: string;
  seniority: string;
  ask: string;
  obsession: string;
  teachable: string;
  tags: string[];
  freeWindowsSummary: string;
  freeSlotCount: number;
  availabilityBreadth: "scarce" | "moderate" | "open";
  chatsThisWeek: number;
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
    db.select().from(schema.matches),
    db.select().from(schema.proposals),
    db.select().from(schema.bookings).where(gte(schema.bookings.slotUtc, new Date(now.getTime() - 7 * 24 * 3600_000))),
    db.select().from(schema.feedback).orderBy(desc(schema.feedback.createdAt)).limit(50),
    db.select().from(schema.notebookEntries).where(eq(schema.notebookEntries.archived, false)).orderBy(desc(schema.notebookEntries.createdAt)).limit(25),
    db.select().from(schema.agentRuns).orderBy(desc(schema.agentRuns.createdAt)).limit(1),
  ]);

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

  // Chats this ISO week in America/New_York
  const nyStartOfWeek = DateTime.fromJSDate(now, { zone: "America/New_York" }).startOf("week").toMillis();
  const nyEndOfWeek = DateTime.fromJSDate(now, { zone: "America/New_York" }).endOf("week").toMillis();
  const chatsThisWeekByPerson = new Map<string, number>();
  for (const b of allBookings) {
    const ms = b.slotUtc.getTime();
    if (ms >= nyStartOfWeek && ms <= nyEndOfWeek) {
      chatsThisWeekByPerson.set(b.personId, (chatsThisWeekByPerson.get(b.personId) ?? 0) + 1);
    }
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

  // Build cards & expanded free slots for active, opted-in, profile-approved persons
  const slotsByPerson: Record<string, SlotCandidate[]> = {};
  const needingAction: CompactRoomCard[] = [];
  const otherParticipants: CompactRoomCard[] = [];

  for (const p of allPersons) {
    if (p.status !== "active" || !p.optedIn) continue;
    const prof = approvedProfileByPerson.get(p.id);
    if (!prof) continue;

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

    const freeSlots = expandFreeSlots(rules, exceptions, [...personBookings, ...heldIntervals], now);
    slotsByPerson[p.id] = freeSlots;

    const breadth: "scarce" | "moderate" | "open" =
      freeSlots.length <= 4 ? "scarce" : freeSlots.length <= 16 ? "moderate" : "open";
    const chatsThisWeek = chatsThisWeekByPerson.get(p.id) ?? 0;
    const hasLiveProposal = liveProposalPersons.has(p.id);
    const waitingSinceMs = (p.waitingSince ?? p.createdAt).getTime();
    const waitingDays = Math.max(0, Math.round((now.getTime() - waitingSinceMs) / (24 * 3600_000)));

    const latestFb = allFeedback.find((f) => f.personId === p.id);
    const recentFeedbackSummary = latestFb
      ? `last spark ${latestFb.spark}/5${latestFb.whoElse.length ? `; suggested ${latestFb.whoElse.join(", ")}` : ""}`
      : null;

    const card: CompactRoomCard = {
      id: p.id,
      team: p.team,
      seniority: p.seniority,
      ask: getField(prof.fields, "ask"),
      obsession: getField(prof.fields, "obsession"),
      teachable: getField(prof.fields, "teachable"),
      tags: prof.tags ?? [],
      freeWindowsSummary: summarizeFreeWindows(freeSlots),
      freeSlotCount: freeSlots.length,
      availabilityBreadth: breadth,
      chatsThisWeek,
      hasLiveProposal,
      waitingDays,
      slowResponder: p.slowResponderFlag,
      pastPartnerIds: Array.from(pastPartnersByPerson.get(p.id) ?? []),
      recentFeedbackSummary,
    };

    if (!hasLiveProposal && chatsThisWeek < 2) {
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
