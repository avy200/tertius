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
import { and, desc, eq, gt, inArray } from "drizzle-orm";
import {
  MAX_WEEKLY_CHATS,
  shouldSendAvailabilityNudge,
  validateMatchGroup,
  type PersonStatus,
  type ProfileField,
} from "@/lib/domain";
import { checkSlots, formatSlot, getNyIsoWeekKey, isNyFriday } from "@/lib/time";
import { acquireRunDebounceLock } from "@/lib/redis";
import { getNotifier } from "@/lib/notifier";
import { buildSignedLink } from "@/lib/auth";
import { getModel, type Model } from "@/lib/model";
import { buildRoomSnapshot, RoomSnapshot } from "./snapshot";
import { buildSystemBlocks, getCompileManifest } from "./mindprint";
import { ShortlistOutputSchema, DecideOutputSchema } from "./schemas";
import { addRescueMemberToConfirmedPair, createProposalForMatch } from "./proposals";
import { generateMatchIntros } from "./intros";
import { getShuffledCafeOrder } from "./cafes";
import { validateActionAgainstSnapshot } from "./validate";

const MATCHING_BUNDLES = ["system-spec", "matching-and-serendipity"] as const;

/**
 * Pick up to `maxCount` shared slots diversified across distinct time blocks
 * (at least 90 minutes apart) so offered slots don't collapse into one afternoon.
 */
function pickDiversifiedSlots<T extends { startMs: number }>(slots: T[], maxCount = 6): T[] {
  const MIN_GAP_MS = 90 * 60 * 1000;
  const diverse: T[] = [];
  for (const s of slots) {
    if (diverse.length >= maxCount) break;
    if (diverse.every((d) => Math.abs(d.startMs - s.startMs) >= MIN_GAP_MS)) {
      diverse.push(s);
    }
  }
  for (const s of slots) {
    if (diverse.length >= maxCount) break;
    if (!diverse.includes(s)) diverse.push(s);
  }
  return diverse.sort((a, b) => a.startMs - b.startMs);
}

export type AgentRunStage =
  | "queued"
  | "snapshot"
  | "pass1"
  | "slots"
  | "pass2"
  | "executing"
  | "done";

export interface AgentRunStatusSummary {
  id: string;
  status: "running" | "completed" | "failed";
  stage: AgentRunStage;
  executedCount: number;
  rejectedCount: number;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}

const ACTIVE_RUN_WINDOW_MS = 5 * 60 * 1000;

/**
 * Create a durable `agent_runs` row in `running` state before scheduling async work.
 * Idempotent: if another run is already `running` within the last 5 minutes, returns it
 * instead of spawning a duplicate LLM pass.
 */
export async function createPendingAgentRun(trigger: string): Promise<{
  runId: string;
  stage: AgentRunStage;
  resumed: boolean;
}> {
  const db = getDb();
  const cutoff = new Date(Date.now() - ACTIVE_RUN_WINDOW_MS);
  const existing = await db
    .select({ id: schema.agentRuns.id, stage: schema.agentRuns.stage })
    .from(schema.agentRuns)
    .where(and(eq(schema.agentRuns.status, "running"), gt(schema.agentRuns.createdAt, cutoff)))
    .orderBy(desc(schema.agentRuns.createdAt))
    .limit(1);

  if (existing[0]) {
    return { runId: existing[0].id, stage: existing[0].stage, resumed: true };
  }

  const manifest = getCompileManifest();
  const runId = `run_${crypto.randomBytes(6).toString("hex")}`;
  await db.insert(schema.agentRuns).values({
    id: runId,
    trigger,
    status: "running",
    stage: "queued",
    snapshotHash: "pending",
    promptVersion: manifest.prompt_version_id,
    model: "pending",
    input: {},
    actionsExecuted: [],
    actionsRejected: [],
    costUsd: 0,
  });
  return { runId, stage: "queued", resumed: false };
}

/**
 * Read durable run status by `runId`, or return the latest in-flight `running` run
 * within the last 5 minutes so clients can auto-attach after refresh or screen lock.
 */
export async function getAgentRunStatus(runId?: string): Promise<AgentRunStatusSummary | null> {
  const db = getDb();
  const rows = runId
    ? await db.select().from(schema.agentRuns).where(eq(schema.agentRuns.id, runId)).limit(1)
    : await db
        .select()
        .from(schema.agentRuns)
        .where(
          and(
            eq(schema.agentRuns.status, "running"),
            gt(schema.agentRuns.createdAt, new Date(Date.now() - ACTIVE_RUN_WINDOW_MS))
          )
        )
        .orderBy(desc(schema.agentRuns.createdAt))
        .limit(1);

  const row = rows[0];
  if (!row) return null;

  return {
    id: row.id,
    status: row.status,
    stage: row.stage,
    executedCount: Array.isArray(row.actionsExecuted) ? row.actionsExecuted.length : 0,
    rejectedCount: Array.isArray(row.actionsRejected) ? row.actionsRejected.length : 0,
    error: row.error ?? null,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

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
  runId?: string;
  priorityPersonId?: string;
  bypassDebounce?: boolean;
  dryRun?: boolean;
  overrideModel?: string;
  snapshotOverride?: RoomSnapshot;
  model?: Model;
}): Promise<RunResult> {
  const manifest = getCompileManifest();
  const model = opts.model ?? getModel();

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
  const runId = opts.runId ?? `run_${crypto.randomBytes(6).toString("hex")}`;

  if (!opts.dryRun && !opts.runId) {
    await db.insert(schema.agentRuns).values({
      id: runId,
      trigger: opts.trigger,
      status: "running",
      stage: "snapshot",
      snapshotHash: "pending",
      promptVersion: manifest.prompt_version_id,
      model: opts.overrideModel ?? "pending",
      input: {},
      actionsExecuted: [],
      actionsRejected: [],
      costUsd: 0,
    });
  }

  const setStage = async (stage: AgentRunStage) => {
    if (opts.dryRun) return;
    await db.update(schema.agentRuns).set({ stage }).where(eq(schema.agentRuns.id, runId));
  };

  try {
    await setStage("snapshot");
    const { snapshot, slotsByPerson } = await buildRoomSnapshot();
    const activeSnapshot = opts.snapshotOverride ?? snapshot;

    if (activeSnapshot.peopleNeedingAction.length < 2) {
      if (!opts.dryRun) {
        await db
          .update(schema.agentRuns)
          .set({
            status: "completed",
            stage: "done",
            snapshotHash: activeSnapshot.snapshotHash,
            model: opts.overrideModel ?? "none",
            input: activeSnapshot,
            output: { actions: [] },
            actionsExecuted: [],
            actionsRejected: [],
            costUsd: 0,
            completedAt: new Date(),
          })
          .where(eq(schema.agentRuns.id, runId));
      }
      return {
        runId,
        promptVersion: manifest.prompt_version_id,
        snapshotHash: activeSnapshot.snapshotHash,
        actionsExecuted: [],
        actionsRejected: [],
        costUsd: 0,
      };
    }

    // Identify real human participants vs seeded @company.local demo personas so Pass 1/Pass 2
    // prioritize real people and never waste demo coworkers on demo-to-demo pairs.
    const needingIds = activeSnapshot.peopleNeedingAction.map((c) => c.id);
    const needingPersonRows =
      needingIds.length > 0
        ? await db
            .select({ id: schema.persons.id, email: schema.persons.email })
            .from(schema.persons)
            .where(inArray(schema.persons.id, needingIds))
        : [];
    const realWaitingIds = needingPersonRows
      .filter((p) => !p.email.endsWith("@company.local"))
      .map((p) => p.id);
    const demoWaitingIds = needingPersonRows
      .filter((p) => p.email.endsWith("@company.local"))
      .map((p) => p.id);
    const demoPoolGuidancePass1 =
      realWaitingIds.length > 0 && demoWaitingIds.length > 0
        ? `\nReal participants waiting: [${realWaitingIds.join(", ")}]. Prioritize finding the strongest genuine cross-team bridge for EVERY waiting real participant (look for oblique craft, curiosity, or human temperament connections rather than holding them when shared slots exist). Do NOT pair two demo-pool accounts ([${demoWaitingIds.join(", ")}]) with each other.`
        : "";
    const demoPoolGuidancePass2 =
      realWaitingIds.length > 0 && demoWaitingIds.length > 0
        ? `\n- Real participants waiting: [${realWaitingIds.join(", ")}]. For every candidate involving a real participant that has >= 1 shared slot and grounded profile quotes, emit \`propose_match\` rather than \`hold\`. Do NOT emit \`propose_match\` where every member is in [${demoWaitingIds.join(", ")}].`
        : "";

    // ── PASS 1: SHORTLIST ─────────────────────────────────────────────────────
    await setStage("pass1");
    const pass1 = await model.generateJson(
    {
      system: buildSystemBlocks("matching", [...MATCHING_BUNDLES]),
      tier: "primary",
      modelOverride: opts.overrideModel,
      maxTokens: 16000,
      messages: [
        {
          role: "user",
          content: `Execute method M2-whole-room-shortlist (Pass 1: Shortlist).
Use STABLE IDs ONLY (never names). Place scarce-availability and longest-waiting people first. Aim for one handle + one gap (preferring offer-meets-ask). Hold honestly if no strong match exists.${demoPoolGuidancePass1}${
            opts.priorityPersonId
              ? `\nInteractive demo priority: ${opts.priorityPersonId} just triggered this run—include ${opts.priorityPersonId} in your shortlist with the strongest genuine cross-team bridge available (look for oblique craft, temperament, or curiosity connections rather than holding ${opts.priorityPersonId}).`
              : ""
          }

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
    },
    ShortlistOutputSchema
  );

  const shortlist = pass1.data;

  // Normalize any LLM-shortened ID prefixes (e.g. "p_e424" -> "p_e424e49f06") iff uniquely matched
  const knownIds = Object.keys(slotsByPerson);
  const resolveCanonicalId = (rawId: string): string => {
    if (slotsByPerson[rawId]) return rawId;
    if (rawId.startsWith("p_") && rawId.length >= 5) {
      const matches = knownIds.filter((id) => id.startsWith(rawId));
      if (matches.length === 1) return matches[0];
    }
    return rawId;
  };

  // ── CODE BRIDGE: COMPUTE EXACT SHARED SLOTS + FULL APPROVED PROFILES ─────
  await setStage("slots");
  const shortlistedIds = new Set<string>();
  const computedCandidates = shortlist.candidates.map((c) => {
    const canonicalMembers = c.members.map(resolveCanonicalId);
    for (const id of canonicalMembers) shortlistedIds.add(id);
    const memberSlots: Record<string, (typeof slotsByPerson)[string]> = {};
    for (const id of canonicalMembers) {
      memberSlots[id] = slotsByPerson[id] ?? [];
    }
    const slotCheck = checkSlots(memberSlots);
    return {
      ...c,
      members: canonicalMembers,
      sharedSlots: pickDiversifiedSlots(slotCheck.sharedSlots, 6),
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
  await setStage("pass2");
  const pass2 = await model.generateJson(
    {
      system: buildSystemBlocks("matching", [...MATCHING_BUNDLES]),
      tier: "primary",
      modelOverride: opts.overrideModel,
      maxTokens: 16000,
      messages: [
        {
          role: "user",
          content: `Execute method M3-match-decide (Pass 2: Decide).
Rules:
- Choose slotsUtc ONLY from each candidate's code-computed \`sharedSlots\` (2-3 earliest comparable slots).
- Every \`propose_match\` MUST include \`rationaleQuotes\` quoting exact verbatim substrings from the approved profile fields below.
- Use STABLE IDs ONLY (never names).
- Drop any candidate with 0 shared slots (emit \`hold\` or \`note\` instead).${demoPoolGuidancePass2}${
            opts.priorityPersonId
              ? `\n- Interactive demo priority: if a candidate including ${opts.priorityPersonId} has >= 1 shared slot and grounded profile quotes, emit \`propose_match\` for them rather than \`hold\`.`
              : ""
          }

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
    },
    DecideOutputSchema
  );

  const decide = pass2.data;
  const totalCostUsd = pass1.costUsd + pass2.costUsd;

  // ── VERIFIED GATE (`domain.ts`) & EXECUTION ───────────────────────────────
  await setStage("executing");
  const actionsExecuted: unknown[] = [];
  const actionsRejected: Array<{ action: unknown; rule: string }> = [];
  const proposedInThisRun = new Set<string>();

  for (const action of decide.actions) {
    const verdict = validateActionAgainstSnapshot(action, {
      snapshot: activeSnapshot,
      slotsByPerson,
      fullProfilesByPerson,
      alreadyProposedInRun: proposedInThisRun,
    });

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

    try {
      if (action.type === "propose_match") {
        // Never lock seeded @company.local demo personas into demo-only proposals
        // (nobody accepts demo-to-demo invites, which would starve real human testers)
        const memberEmails = await db
          .select({ id: schema.persons.id, email: schema.persons.email })
          .from(schema.persons)
          .where(inArray(schema.persons.id, action.members));
        if (
          memberEmails.length === action.members.length &&
          memberEmails.every((m) => m.email.endsWith("@company.local"))
        ) {
          actionsRejected.push({
            action,
            rule: "Skipped demo-only match to keep demo personas available for real participants",
          });
          continue;
        }
        const menuOrder = await getShuffledCafeOrder();
        const created = await createProposalForMatch({
          members: action.members,
          trioOrigin: action.trioOrigin,
          slotsUtc: action.slotsUtc,
          rationale: action.rationale,
          rationaleQuotes: action.rationaleQuotes,
          runId,
          menuOrder,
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
        if (pRows[0] && pRows[0].status === "active" && pRows[0].optedIn) {
          const link = buildSignedLink("/home", pRows[0].id);
          const sent = await getNotifier().sendSms(
            pRows[0].id,
            pRows[0].phone,
            "tertius_note",
            `${action.text} ${link}`
          );
          if (sent.sent) {
            actionsExecuted.push(action);
          } else {
            actionsRejected.push({ action, rule: `SMS not sent (${sent.reason ?? "suppressed"})` });
          }
        } else {
          actionsRejected.push({
            action,
            rule: `Cannot send_message to paused, opted-out, or unknown person ${action.personId}`,
          });
        }
      }
    } catch (actionErr) {
      // Isolate per-action conflicts (e.g. concurrent proposal race) so remaining valid actions still execute
      actionsRejected.push({
        action,
        rule: actionErr instanceof Error ? actionErr.message : "Action execution failed",
      });
    }
  }

  if (!opts.dryRun) {
    await db
      .update(schema.agentRuns)
      .set({
        status: "completed",
        stage: "done",
        snapshotHash: activeSnapshot.snapshotHash,
        model: pass2.model,
        input: activeSnapshot,
        shortlistOutput: shortlist,
        slotsComputed: computedCandidates,
        output: decide,
        actionsExecuted,
        actionsRejected,
        costUsd: totalCostUsd,
        completedAt: new Date(),
      })
      .where(eq(schema.agentRuns.id, runId));
  }

  return {
    runId,
    promptVersion: manifest.prompt_version_id,
    snapshotHash: activeSnapshot.snapshotHash,
    actionsExecuted,
    actionsRejected,
    costUsd: totalCostUsd,
  };
  } catch (err) {
    if (!opts.dryRun) {
      await db
        .update(schema.agentRuns)
        .set({
          status: "failed",
          error: err instanceof Error ? err.message : "Matching run failed",
          completedAt: new Date(),
        })
        .where(eq(schema.agentRuns.id, runId))
        .catch(() => {});
    }
    throw err;
  }
}

/**
 * Friday availability refresh nudge:
 * Runs only on Fridays (America/New_York). For active, non-paused, approved members
 * without a connected Google Calendar:
 * - If they have zero open manual windows for next week, sends one gentle SMS to add hours or pause.
 * - Their saved weekly pattern otherwise keeps rolling automatically across the 4-week horizon.
 */
export async function sweepAvailabilityNudges(
  now: Date = new Date()
): Promise<{ checked: number; nudged: number; skippedReason?: string }> {
  if (!isNyFriday(now)) {
    return { checked: 0, nudged: 0, skippedReason: "not_friday_ny" };
  }

  const db = getDb();
  const [activePersons, allRules, allTokens, allProfiles] = await Promise.all([
    db.select().from(schema.persons).where(eq(schema.persons.status, "active")),
    db.select().from(schema.availabilityRules),
    db.select().from(schema.googleCalendarTokens),
    db.select().from(schema.profiles),
  ]);

  const approvedSet = new Set(allProfiles.filter((p) => p.approvedAt).map((p) => p.personId));
  const connectedCalSet = new Set(
    allTokens.filter((t) => t.syncStatus === "connected").map((t) => t.personId)
  );
  const rulesByPerson = new Map<string, number>();
  for (const r of allRules) {
    rulesByPerson.set(r.personId, (rulesByPerson.get(r.personId) ?? 0) + 1);
  }

  let checked = 0;
  let nudged = 0;
  for (const person of activePersons) {
    checked += 1;
    const ruleCount = rulesByPerson.get(person.id) ?? 0;
    const eligible = shouldSendAvailabilityNudge(
      true,
      person.status as "active" | "paused" | "opted_out",
      person.optedIn,
      approvedSet.has(person.id),
      connectedCalSet.has(person.id),
      ruleCount
    );
    if (eligible) {
      const link = buildSignedLink("/availability", person.id);
      await getNotifier().sendSms(
        person.id,
        person.phone,
        "availability_nudge",
        `Quick check from Tertius—you have no coffee hours open for next week. Add a window or pause anytime: ${link}`
      );
      nudged += 1;
    }
  }

  return { checked, nudged };
}

export interface RescueOutcome {
  personId: string;
  outcome: "joined_existing_trio" | "new_pair_invited" | "queued_for_next_run";
  matchId?: string;
  proposalId?: string;
}

/**
 * Post-cancellation rescue:
 * 1. Immediately SMS each stood-up participant that their chat was cancelled & we're searching.
 * 2. First try joining an existing confirmed pair at the exact same `slotUtc` (`trioOrigin = "rescue"`):
 *    if found, fold them in, regenerate intro notes for all 3 people, and SMS all 3.
 * 3. Otherwise try creating a fresh 1:1 invite at the exact same `slotUtc` with an eligible free person.
 * 4. Otherwise record a priority notebook note so the next matching run picks them up first.
 */
export async function rescueCancelledSlot(opts: {
  stoodUpPersonIds: string[];
  slotUtc: string | null;
  excludePersonIds: string[];
}): Promise<RescueOutcome[]> {
  const db = getDb();
  const notifier = getNotifier();
  const outcomes: RescueOutcome[] = [];

  if (opts.stoodUpPersonIds.length === 0) return outcomes;

  const stoodUpRows = await db
    .select()
    .from(schema.persons)
    .where(inArray(schema.persons.id, opts.stoodUpPersonIds));
  const slotLabel = opts.slotUtc ? formatSlot(Date.parse(opts.slotUtc)).labelNy : "your upcoming slot";

  for (const person of stoodUpRows) {
    await notifier.sendSms(
      person.id,
      person.phone,
      "match_cancelled",
      `Heads up: your ${slotLabel} coffee chat was cancelled. Please remove the old calendar invite. Looking for a replacement at that same time now.`
    );
  }

  if (!opts.slotUtc) {
    return opts.stoodUpPersonIds.map((personId) => ({
      personId,
      outcome: "queued_for_next_run",
    }));
  }

  const slotMs = Date.parse(opts.slotUtc);
  const targetWeekKey = getNyIsoWeekKey(slotMs);
  const excludeSet = new Set(opts.excludePersonIds);
  const claimedPartnerIds = new Set<string>();
  const { snapshot, slotsByPerson } = await buildRoomSnapshot();
  const cardById = new Map(
    [...snapshot.peopleNeedingAction, ...snapshot.otherParticipants].map((c) => [c.id, c])
  );

  const [confirmedMatches, allBookings, allPersons, allCafes] = await Promise.all([
    db.select().from(schema.matches).where(eq(schema.matches.status, "confirmed")),
    db.select().from(schema.bookings),
    db.select().from(schema.persons),
    db.select().from(schema.cafes),
  ]);
  const personById = new Map(allPersons.map((p) => [p.id, p]));
  const cafeById = new Map(allCafes.map((c) => [c.id, c]));

  for (const stoodUpId of opts.stoodUpPersonIds) {
    const stoodUpCard = cardById.get(stoodUpId);
    const stoodUpPerson = personById.get(stoodUpId);
    if (!stoodUpCard || !stoodUpPerson || stoodUpPerson.status !== "active" || !stoodUpPerson.optedIn) {
      outcomes.push({ personId: stoodUpId, outcome: "queued_for_next_run" });
      continue;
    }

    // Path A: Try joining an existing confirmed 2-person match at the exact same slotUtc
    let rescued = false;
    for (const m of confirmedMatches) {
      if (m.members.length !== 2) continue;
      if (m.members.includes(stoodUpId)) continue;
      if (m.members.some((id) => excludeSet.has(id))) continue;

      const matchBooking = allBookings.find((b) => b.matchId === m.id);
      if (!matchBooking || matchBooking.slotUtc.getTime() !== slotMs) continue;

      // Case-insensitive team diversity check + full eligibility via domain.ts
      const trioMembers = [...m.members, stoodUpId];
      const normalizedTeams = trioMembers.map((id) =>
        (personById.get(id)?.team ?? "Unknown").trim().toLowerCase()
      );
      if (new Set(normalizedTeams).size !== trioMembers.length) continue;

      const eligibilities = trioMembers.map((id) => {
        const p = personById.get(id);
        const card = cardById.get(id);
        const targetWeekChats = card?.chatsByWeek[targetWeekKey] ?? card?.chatsThisWeek ?? 0;
        // Existing pair members already have this confirmed match counted in targetWeekChats
        const effectiveChats = id === stoodUpId ? targetWeekChats : Math.max(0, targetWeekChats - 1);
        return {
          id,
          team: p?.team ?? "Unknown",
          status: (p?.status ?? "opted_out") as PersonStatus,
          optedIn: Boolean(p?.optedIn),
          profileApproved: Boolean(card),
          liveProposalCount: 0,
          chatsThisWeek: effectiveChats,
        };
      });
      const check = validateMatchGroup(eligibilities, snapshot.priorPairs);
      if (!check.valid) continue;

      let joined: { matchId: string; members: string[]; cafeId: string | null };
      try {
        joined = await addRescueMemberToConfirmedPair({
          existingMatchId: m.id,
          rescuePersonId: stoodUpId,
          slotUtc: opts.slotUtc,
        });
      } catch {
        // Conflict or race on this pair; continue scanning
        continue;
      }

      // Update local state so another stood-up member in a trio cancel won't target this match again
      m.members = joined.members;

      // Post-commit intro generation & SMS isolated from DB commit so failures never fall through to Path B
      try {
        await generateMatchIntros(joined.matchId);
        const cafe = joined.cafeId ? cafeById.get(joined.cafeId) : undefined;
        const cafeSuffix = cafe ? ` at ${cafe.name} (${cafe.address})` : "";

        for (const memberId of joined.members) {
          const member = personById.get(memberId);
          if (!member) continue;
          const link = buildSignedLink(`/match/${joined.matchId}`, member.id);
          const msg =
            memberId === stoodUpId
              ? `Found a spot! You've joined a ${slotLabel} coffee trio${cafeSuffix}. Read your intro: ${link}`
              : `Update: a third colleague joined your ${slotLabel} coffee${cafeSuffix}. Fresh intro notes for all 3 are ready: ${link}`;
          await notifier.sendSms(member.id, member.phone, "match_rescue_trio", msg);
        }
      } catch (postErr) {
        console.error(
          `[rescueCancelledSlot] Post-commit intro/SMS failed for ${joined.matchId}:`,
          postErr
        );
      }

      outcomes.push({
        personId: stoodUpId,
        outcome: "joined_existing_trio",
        matchId: joined.matchId,
      });
      rescued = true;
      break;
    }
    if (rescued) continue;

    // Path B: Try a fresh 1:1 invite at the exact same slotUtc with an eligible free colleague
    const stoodUpWeekChats = stoodUpCard.chatsByWeek[targetWeekKey] ?? stoodUpCard.chatsThisWeek;
    const canInviteNewPair =
      !stoodUpCard.hasLiveProposal && stoodUpWeekChats < MAX_WEEKLY_CHATS;

    const partnerCard = canInviteNewPair
      ? snapshot.peopleNeedingAction.find((c) => {
          if (c.id === stoodUpId || excludeSet.has(c.id) || claimedPartnerIds.has(c.id)) {
            return false;
          }
          if (c.hasLiveProposal) return false;
          if ((c.chatsByWeek[targetWeekKey] ?? c.chatsThisWeek) >= MAX_WEEKLY_CHATS) {
            return false;
          }
          if (c.team.trim().toLowerCase() === stoodUpCard.team.trim().toLowerCase()) {
            return false;
          }
          if (c.pastPartnerIds.includes(stoodUpId)) return false;
          const slots = slotsByPerson[c.id] ?? [];
          return slots.some((s) => s.startUtc === opts.slotUtc);
        })
      : undefined;

    if (partnerCard) {
      const menuOrder = await getShuffledCafeOrder();
      const expiresAt = new Date(Math.min(Date.now() + 48 * 3600_000, slotMs));
      const created = await createProposalForMatch({
        members: [stoodUpId, partnerCard.id],
        trioOrigin: "pair",
        slotsUtc: [opts.slotUtc],
        rationale: `Same-slot rescue pairing for ${stoodUpId} after cancellation, matching with available cross-team colleague ${partnerCard.id}.`,
        rationaleQuotes: [],
        menuOrder,
        runId: "rescue_cancel",
        expiresAt,
      });
      claimedPartnerIds.add(partnerCard.id);
      claimedPartnerIds.add(stoodUpId);
      outcomes.push({
        personId: stoodUpId,
        outcome: "new_pair_invited",
        matchId: created.matchId,
        proposalId: created.proposalId,
      });
      continue;
    }

    // Path C: Queue priority notebook note for next run
    await db.insert(schema.notebookEntries).values({
      kind: "note",
      entry: `Priority rescue: ${stoodUpId} was cancelled on for ${slotLabel}; prioritize on next matching run.`,
    });
    outcomes.push({ personId: stoodUpId, outcome: "queued_for_next_run" });
  }

  return outcomes;
}
