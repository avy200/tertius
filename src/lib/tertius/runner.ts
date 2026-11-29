/**
 * runner.ts — Headless Two-Pass Tertius Matching Engine
 *
 * Pass 1 (Shortlist): Snapshot -> candidate pairs/trios + holds/nudges
 * Code bridge: checkSlots() + full approved profiles for shortlisted members
 * Pass 2 (Decide): Slots + full profiles -> validated JSON actions
 *
 * Every action passes through `domain.ts` + Zod + verbatim quote verification
 * before mutating Postgres/Redis/Telnyx. Every run is logged to `agent_runs`
 * for exact-artifact replay (`/api/diag/runs/:id/replay`).
 */

import crypto from "crypto";
import { getDb, schema } from "@/db";
import { desc, eq, inArray } from "drizzle-orm";
import {
  validateMatchGroup,
  verifyRationaleQuotes,
  MemberEligibility,
  ProfileField,
} from "@/lib/domain";
import { checkSlots } from "@/lib/time";
import { acquireRunDebounceLock } from "@/lib/redis";
import { getNotifier } from "@/lib/notifier";
import { buildSignedLink } from "@/lib/auth";
import { buildRoomSnapshot, RoomSnapshot } from "./snapshot";
import { callTertiusClaude, getCompileManifest } from "./mindprint";
import {
  ShortlistOutputSchema,
  DecideOutputSchema,
  extractJsonFromModelText,
  TertiusAction,
} from "./schemas";
import { createProposalForMatch } from "./proposals";

export interface RunResult {
  runId: string;
  skipped?: boolean;
  reason?: string;
  promptVersion: string;
  snapshotHash: string;
  actionsExecuted: unknown[];
  actionsRejected: Array<{ action: unknown; rule: string }>;
  costUsd: number;
}

export async function runTertiusMatching(opts: {
  trigger: string;
  bypassDebounce?: boolean;
  dryRun?: boolean;
  overrideModel?: string;
  snapshotOverride?: RoomSnapshot;
}): Promise<RunResult> {
  const manifest = getCompileManifest();

  if (!opts.bypassDebounce && !opts.dryRun) {
    const acquired = await acquireRunDebounceLock(60);
    if (!acquired) {
      return {
        runId: "debounced",
        skipped: true,
        reason: "Debounced (another run triggered within 60s)",
        promptVersion: manifest.prompt_version_id,
        snapshotHash: "",
        actionsExecuted: [],
        actionsRejected: [],
        costUsd: 0,
      };
    }
  }

  const db = getDb();
  const runId = `run_${crypto.randomBytes(6).toString("hex")}`;
  const { snapshot, slotsByPerson } = await buildRoomSnapshot();
  const activeSnapshot = opts.snapshotOverride ?? snapshot;

  if (activeSnapshot.peopleNeedingAction.length < 2) {
    await db.insert(schema.agentRuns).values({
      id: runId,
      trigger: opts.trigger,
      snapshotHash: activeSnapshot.snapshotHash,
      promptVersion: manifest.prompt_version_id,
      model: opts.overrideModel ?? "none",
      input: activeSnapshot,
      output: { actions: [] },
      actionsExecuted: [],
      actionsRejected: [],
      costUsd: 0,
    });
    return {
      runId,
      promptVersion: manifest.prompt_version_id,
      snapshotHash: activeSnapshot.snapshotHash,
      actionsExecuted: [],
      actionsRejected: [],
      costUsd: 0,
    };
  }

  // ── PASS 1: SHORTLIST ─────────────────────────────────────────────────────
  const pass1 = await callTertiusClaude({
    bundles: ["system-spec", "matching-and-serendipity"],
    model: opts.overrideModel,
    messages: [
      {
        role: "user",
        content: `Execute method M2-whole-room-shortlist (Pass 1: Shortlist).
Use STABLE IDs ONLY (never names). Place scarce-availability and longest-waiting people first. Aim for one handle + one gap (preferring offer-meets-ask). Hold honestly if no strong match exists.

ROOM SNAPSHOT:
${JSON.stringify(activeSnapshot, null, 2)}

Return ONLY valid JSON matching ShortlistOutput:
{
  "candidates": [{ "members": ["p_001", "p_002"], "trioOrigin": "pair", "handle": "...", "gap": "...", "offerMeetsAsk": "...", "statusNote": "...", "draftReasoning": "..." }],
  "holds": [{ "personId": "p_003", "reason": "..." }],
  "nudges": [{ "personId": "p_004", "reason": "..." }]
}`,
      },
    ],
    maxTokens: 2500,
  });

  const shortlist = ShortlistOutputSchema.parse(extractJsonFromModelText(pass1.text));

  // ── CODE BRIDGE: COMPUTE EXACT SHARED SLOTS + FULL APPROVED PROFILES ─────
  const shortlistedIds = new Set<string>();
  const computedCandidates = shortlist.candidates.map((c) => {
    for (const id of c.members) shortlistedIds.add(id);
    const memberSlots: Record<string, (typeof slotsByPerson)[string]> = {};
    for (const id of c.members) {
      memberSlots[id] = slotsByPerson[id] ?? [];
    }
    const slotCheck = checkSlots(memberSlots);
    return {
      ...c,
      sharedSlots: slotCheck.sharedSlots.slice(0, 6), // earliest 6 shared 45-min slots
      bottleneckMemberId: slotCheck.bottleneckMemberId,
    };
  });

  const fullProfilesByPerson: Record<
    string,
    { id: string; team: string; seniority: string; bio: string; fields: ProfileField[] }
  > = {};

  if (shortlistedIds.size > 0) {
    const idList = Array.from(shortlistedIds);
    const [pRows, profRows] = await Promise.all([
      db.select().from(schema.persons).where(inArray(schema.persons.id, idList)),
      db
        .select()
        .from(schema.profiles)
        .where(inArray(schema.profiles.personId, idList))
        .orderBy(desc(schema.profiles.version)),
    ]);

    for (const p of pRows) {
      const prof = profRows.find((pr) => pr.personId === p.id && pr.approvedAt !== null);
      if (prof) {
        fullProfilesByPerson[p.id] = {
          id: p.id,
          team: p.team,
          seniority: p.seniority,
          bio: prof.bio,
          fields: prof.fields,
        };
      }
    }
  }

  // ── PASS 2: DECIDE ────────────────────────────────────────────────────────
  const pass2 = await callTertiusClaude({
    bundles: ["system-spec", "matching-and-serendipity"],
    model: opts.overrideModel,
    messages: [
      {
        role: "user",
        content: `Execute method M3-match-decide (Pass 2: Decide).
Rules:
- Choose slotsUtc ONLY from each candidate's code-computed \`sharedSlots\` (2-3 earliest comparable slots).
- Every \`propose_match\` MUST include \`rationaleQuotes\` quoting exact verbatim substrings from the approved profile fields below.
- Use STABLE IDs ONLY (never names).
- Drop any candidate with 0 shared slots (emit \`hold\` or \`note\` instead).

CANDIDATES WITH CODE-COMPUTED SHARED SLOTS:
${JSON.stringify(computedCandidates, null, 2)}

FULL APPROVED PROFILES FOR SHORTLISTED MEMBERS:
${JSON.stringify(fullProfilesByPerson, null, 2)}

HOLDS / NUDGES FROM PASS 1:
${JSON.stringify({ holds: shortlist.holds, nudges: shortlist.nudges }, null, 2)}

Return ONLY valid JSON matching DecideOutput:
{
  "actions": [
    { "type": "propose_match", "members": ["p_001", "p_002"], "trioOrigin": "pair", "slotsUtc": ["..."], "rationale": "...", "rationaleQuotes": [{ "personId": "p_001", "fieldKey": "ask", "quote": "exact substring" }] },
    { "type": "hold", "personId": "p_003", "reason": "..." },
    { "type": "send_message", "personId": "p_004", "text": "..." },
    { "type": "note", "text": "..." },
    { "type": "wake_me", "whenUtc": "2026-12-05T14:00:00.000Z", "reason": "..." }
  ]
}`,
      },
    ],
    maxTokens: 2500,
  });

  const decide = DecideOutputSchema.parse(extractJsonFromModelText(pass2.text));
  const totalCostUsd = pass1.costUsd + pass2.costUsd;

  // ── VERIFIED GATE (`domain.ts`) & EXECUTION ───────────────────────────────
  const actionsExecuted: unknown[] = [];
  const actionsRejected: Array<{ action: unknown; rule: string }> = [];
  const proposedInThisRun = new Set<string>();

  const cardById = new Map(
    [...activeSnapshot.peopleNeedingAction, ...activeSnapshot.otherParticipants].map((c) => [c.id, c])
  );

  for (const action of decide.actions) {
    const verdict = validateActionAgainstDomain(
      action,
      cardById,
      activeSnapshot.priorPairs,
      slotsByPerson,
      fullProfilesByPerson,
      proposedInThisRun
    );

    if (!verdict.valid) {
      actionsRejected.push({ action, rule: verdict.reason });
      continue;
    }

    if (opts.dryRun) {
      actionsExecuted.push(action);
      if (action.type === "propose_match") {
        action.members.forEach((m) => proposedInThisRun.add(m));
      }
      continue;
    }

    if (action.type === "propose_match") {
      const created = await createProposalForMatch({
        members: action.members,
        trioOrigin: action.trioOrigin,
        slotsUtc: action.slotsUtc,
        rationale: action.rationale,
        rationaleQuotes: action.rationaleQuotes,
        runId,
      });
      action.members.forEach((m) => proposedInThisRun.add(m));
      actionsExecuted.push({ ...action, ...created });
    } else if (action.type === "hold") {
      await db.insert(schema.notebookEntries).values({
        runId,
        entry: `Holding ${action.personId}: ${action.reason}`,
        kind: "note",
      });
      actionsExecuted.push(action);
    } else if (action.type === "note") {
      await db.insert(schema.notebookEntries).values({
        runId,
        entry: action.text,
        kind: "note",
      });
      actionsExecuted.push(action);
    } else if (action.type === "wake_me") {
      await db.insert(schema.notebookEntries).values({
        runId,
        entry: `Wake scheduled for ${action.whenUtc}: ${action.reason}`,
        kind: "wake_me",
        wakeAt: new Date(action.whenUtc),
      });
      actionsExecuted.push(action);
    } else if (action.type === "send_message") {
      const pRows = await db
        .select()
        .from(schema.persons)
        .where(eq(schema.persons.id, action.personId))
        .limit(1);
      if (pRows[0]) {
        const link = buildSignedLink("/home", pRows[0].id);
        await getNotifier().sendSms(
          pRows[0].id,
          pRows[0].phone,
          "tertius_note",
          `${action.text} ${link}`
        );
        actionsExecuted.push(action);
      } else {
        actionsRejected.push({ action, rule: `Unknown person ${action.personId}` });
      }
    }
  }

  if (!opts.dryRun) {
    await db.insert(schema.agentRuns).values({
      id: runId,
      trigger: opts.trigger,
      snapshotHash: activeSnapshot.snapshotHash,
      promptVersion: manifest.prompt_version_id,
      model: pass2.model,
      input: activeSnapshot,
      shortlistOutput: shortlist,
      slotsComputed: computedCandidates,
      output: decide,
      actionsExecuted,
      actionsRejected,
      costUsd: totalCostUsd,
    });
  }

  return {
    runId,
    promptVersion: manifest.prompt_version_id,
    snapshotHash: activeSnapshot.snapshotHash,
    actionsExecuted,
    actionsRejected,
    costUsd: totalCostUsd,
  };
}

function validateActionAgainstDomain(
  action: TertiusAction,
  cardById: Map<string, RoomSnapshot["peopleNeedingAction"][number]>,
  priorPairs: Array<{ memberA: string; memberB: string }>,
  slotsByPerson: Record<string, Array<{ startUtc: string }>>,
  fullProfilesByPerson: Record<string, { fields: ProfileField[] }>,
  proposedInThisRun: Set<string>
): { valid: boolean; reason: string } {
  if (action.type !== "propose_match") {
    return { valid: true, reason: "ok" };
  }

  // 1. Group eligibility (Invariant 2 + Invariant 4)
  const eligibilities: MemberEligibility[] = [];
  for (const pid of action.members) {
    const card = cardById.get(pid);
    if (!card) {
      return { valid: false, reason: `Member ${pid} not found in active approved snapshot` };
    }
    eligibilities.push({
      id: card.id,
      team: card.team,
      status: "active",
      optedIn: true,
      profileApproved: true,
      liveProposalCount: card.hasLiveProposal || proposedInThisRun.has(pid) ? 1 : 0,
      chatsThisWeek: card.chatsThisWeek,
    });
  }

  const groupCheck = validateMatchGroup(eligibilities, priorPairs);
  if (!groupCheck.valid) return groupCheck;

  // 2. Every proposed slot must be in the code-computed intersection (Invariant 1 + Hallucination control)
  for (const slotUtc of action.slotsUtc) {
    for (const pid of action.members) {
      const personSlots = slotsByPerson[pid] ?? [];
      if (!personSlots.some((s) => s.startUtc === slotUtc)) {
        return {
          valid: false,
          reason: `Slot ${slotUtc} is not in code-computed free slots for ${pid}`,
        };
      }
    }
  }

  // 3. Verbatim rationale quote check (Hallucination control)
  const fieldsMap: Record<string, ProfileField[]> = {};
  for (const [pid, prof] of Object.entries(fullProfilesByPerson)) {
    fieldsMap[pid] = prof.fields;
  }
  return verifyRationaleQuotes(action.rationaleQuotes, fieldsMap);
}
