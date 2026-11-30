/**
 * time.ts — Deterministic Time & Scheduling Engine
 *
 * All time arithmetic lives here in code — NEVER in the model.
 * - Single company timezone: America/New_York (DST handled by Luxon)
 * - Recurring rules stored as local (weekday 1=Mon..7=Sun, start_local "HH:mm", end_local "HH:mm")
 * - Dated exceptions stored in UTC (kind: "away" | "extra")
 * - External Google Calendar busy intervals padded with a 15-min walk buffer before & after
 * - Lookahead window: from `now` through the end of the 4th calendar week (Sunday 23:59 NY)
 * - 15-minute grid; 45-minute chats require 3 consecutive free 15-min steps
 */

import { DateTime } from "luxon";
import {
  CHAT_DURATION_MINUTES,
  GRID_STEP_MINUTES,
  LOOKAHEAD_WEEKS,
  MAX_WEEKLY_CHATS,
  WALK_BUFFER_MINUTES,
  TimeInterval,
  padBusyIntervals,
} from "./domain";

export const COMPANY_TZ = "America/New_York";
export const STEP_MS = GRID_STEP_MINUTES * 60 * 1000;
export const CHAT_MS = CHAT_DURATION_MINUTES * 60 * 1000;
export const WALK_BUFFER_MS = WALK_BUFFER_MINUTES * 60 * 1000;
export const STEPS_PER_CHAT = CHAT_DURATION_MINUTES / GRID_STEP_MINUTES; // 3

/** Default coffee-chat hours (Mon–Fri 9:30 AM – 4:30 PM NY) when Google Calendar is connected with no custom preferences. */
export const DEFAULT_COFFEE_RULES: AvailabilityRuleInput[] = [
  { weekday: 1, startLocal: "09:30", endLocal: "16:30" },
  { weekday: 2, startLocal: "09:30", endLocal: "16:30" },
  { weekday: 3, startLocal: "09:30", endLocal: "16:30" },
  { weekday: 4, startLocal: "09:30", endLocal: "16:30" },
  { weekday: 5, startLocal: "09:30", endLocal: "16:30" },
];

export interface AvailabilityRuleInput {
  weekday: number; // 1 = Monday .. 7 = Sunday (ISO weekday)
  startLocal: string; // "HH:mm"
  endLocal: string; // "HH:mm"
}

export interface AvailabilityExceptionInput {
  startUtc: Date | string;
  endUtc: Date | string;
  kind: "away" | "extra";
}

export interface SlotCandidate {
  startUtc: string; // ISO-8601 UTC
  endUtc: string; // ISO-8601 UTC
  startMs: number;
  endMs: number;
  labelNy: string; // e.g., "Thu Dec 3, 2:30 PM"
}

function parseLocalTime(hhmm: string): { hour: number; minute: number } {
  const [h, m] = hhmm.split(":").map(Number);
  return { hour: h || 0, minute: m || 0 };
}

function toMs(d: Date | string): number {
  return typeof d === "string" ? Date.parse(d) : d.getTime();
}

/**
 * Lookahead end: Sunday 23:59:59.999 of the 4th calendar week (LOOKAHEAD_WEEKS) in America/New_York.
 */
export function getLookaheadEnd(now: Date = new Date()): DateTime {
  const nyNow = DateTime.fromJSDate(now, { zone: COMPANY_TZ });
  // End of current ISO week (Sunday) + (LOOKAHEAD_WEEKS - 1) additional weeks
  return nyNow.endOf("week").plus({ weeks: LOOKAHEAD_WEEKS - 1 });
}

/**
 * ISO calendar week key in America/New_York (e.g. "2026-W49") for per-week chat cap checks.
 */
export function getNyIsoWeekKey(ms: number): string {
  const dt = DateTime.fromMillis(ms, { zone: COMPANY_TZ });
  return `${dt.weekYear}-W${String(dt.weekNumber).padStart(2, "0")}`;
}

/**
 * Current ISO calendar week bounds [startMs, endMs] in America/New_York.
 */
export function getCurrentNyWeekBounds(now: Date = new Date()): { startMs: number; endMs: number } {
  const nyNow = DateTime.fromJSDate(now, { zone: COMPANY_TZ });
  return {
    startMs: nyNow.startOf("week").toMillis(),
    endMs: nyNow.endOf("week").toMillis(),
  };
}

/**
 * Whole days elapsed since `since` (clamped at 0).
 */
export function computeWaitingDays(since: Date, now: Date = new Date()): number {
  return Math.max(0, Math.round((now.getTime() - since.getTime()) / (24 * 3600_000)));
}

export interface ExpandFreeSlotsOptions {
  /** External calendar busy intervals (padded by walkBufferMs before & after). */
  calendarBusy?: TimeInterval[];
  /** Buffer padded before and after each external calendar busy interval (default 15 min). */
  walkBufferMs?: number;
  /** Existing booked chats per NY ISO week key (e.g. { "2026-W49": 2 }); weeks at cap are excluded. */
  chatsByWeek?: Record<string, number>;
  /** Weekly chat cap (defaults to MAX_WEEKLY_CHATS = 2). */
  maxWeeklyChats?: number;
  /** When true and `rules` is empty, falls back to DEFAULT_COFFEE_RULES (Mon–Fri 9:30–16:30 NY). */
  useDefaultHoursWhenEmpty?: boolean;
}

/**
 * Expand a person's recurring local rules + dated exceptions into concrete UTC
 * intervals, subtract booked/held slots and padded Google Calendar busy blocks,
 * filter out weeks already at the weekly chat cap, and return all valid 45-min
 * starts aligned to the 15-minute grid over the 4-week lookahead window.
 */
export function expandFreeSlots(
  rules: AvailabilityRuleInput[],
  exceptions: AvailabilityExceptionInput[],
  busyIntervals: TimeInterval[],
  now: Date = new Date(),
  opts?: ExpandFreeSlotsOptions
): SlotCandidate[] {
  const effectiveRules =
    rules.length === 0 && opts?.useDefaultHoursWhenEmpty ? DEFAULT_COFFEE_RULES : rules;

  const nyNow = DateTime.fromJSDate(now, { zone: COMPANY_TZ });
  // Require at least 2 hours lead time from now, rounded up to next 15-min mark
  const earliestMs = Math.ceil((nyNow.toMillis() + 2 * 60 * 60 * 1000) / STEP_MS) * STEP_MS;
  const endNy = getLookaheadEnd(now);
  const endMs = endNy.toMillis();

  // 1. Expand recurring rules day-by-day in America/New_York (handles DST transitions!)
  const availableIntervals: TimeInterval[] = [];
  let cursor = nyNow.startOf("day");
  while (cursor.toMillis() <= endMs) {
    const dayRules = effectiveRules.filter((r) => r.weekday === cursor.weekday);
    for (const r of dayRules) {
      const s = parseLocalTime(r.startLocal);
      const e = parseLocalTime(r.endLocal);
      const startDt = cursor.set({ hour: s.hour, minute: s.minute, second: 0, millisecond: 0 });
      const endDt = cursor.set({ hour: e.hour, minute: e.minute, second: 0, millisecond: 0 });
      if (endDt.toMillis() > startDt.toMillis()) {
        availableIntervals.push({ startMs: startDt.toMillis(), endMs: endDt.toMillis() });
      }
    }
    cursor = cursor.plus({ days: 1 });
  }

  // 2. Add "extra" exceptions and collect "away" exceptions
  const awayIntervals: TimeInterval[] = [];
  for (const ex of exceptions) {
    const iv = { startMs: toMs(ex.startUtc), endMs: toMs(ex.endUtc) };
    if (iv.endMs <= iv.startMs) continue;
    if (ex.kind === "extra") {
      availableIntervals.push(iv);
    } else {
      awayIntervals.push(iv);
    }
  }

  const paddedCalendarBusy = opts?.calendarBusy?.length
    ? padBusyIntervals(opts.calendarBusy, Math.max(0, opts.walkBufferMs ?? WALK_BUFFER_MS))
    : [];

  const allBlocked = [...awayIntervals, ...busyIntervals, ...paddedCalendarBusy];

  // 3. Collect all free 15-minute steps
  const freeSteps = new Set<number>();
  for (const iv of availableIntervals) {
    const startStep = Math.ceil(Math.max(iv.startMs, earliestMs) / STEP_MS) * STEP_MS;
    const endStep = Math.floor(Math.min(iv.endMs, endMs) / STEP_MS) * STEP_MS;
    for (let t = startStep; t + STEP_MS <= endStep; t += STEP_MS) {
      const stepEnd = t + STEP_MS;
      const blocked = allBlocked.some((b) => t < b.endMs && b.startMs < stepEnd);
      if (!blocked) {
        freeSteps.add(t);
      }
    }
  }

  // 4. A 45-minute chat requires 3 consecutive free 15-minute steps,
  //    and the slot's NY ISO week must be under the weekly chat cap.
  const maxWeekly = opts?.maxWeeklyChats ?? MAX_WEEKLY_CHATS;
  const chatsByWeek = opts?.chatsByWeek;
  const sortedSteps = Array.from(freeSteps).sort((a, b) => a - b);
  const candidates: SlotCandidate[] = [];
  for (const t of sortedSteps) {
    if (chatsByWeek) {
      const weekKey = getNyIsoWeekKey(t);
      if ((chatsByWeek[weekKey] ?? 0) >= maxWeekly) {
        continue;
      }
    }
    let ok = true;
    for (let k = 0; k < STEPS_PER_CHAT; k++) {
      if (!freeSteps.has(t + k * STEP_MS)) {
        ok = false;
        break;
      }
    }
    if (ok) {
      candidates.push(formatSlot(t));
    }
  }

  return candidates;
}

export function formatSlot(startMs: number): SlotCandidate {
  const endMs = startMs + CHAT_MS;
  const startDt = DateTime.fromMillis(startMs, { zone: COMPANY_TZ });
  return {
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
    startMs,
    endMs,
    labelNy: startDt.toFormat("ccc LLL d, h:mm a"),
  };
}

export interface SharedSlotsResult {
  sharedSlots: SlotCandidate[];
  countsByMember: Record<string, number>;
  bottleneckMemberId: string | null;
}

/**
 * Intersect free 45-min slots across 2 or 3 members and identify the availability bottleneck.
 */
export function checkSlots(
  slotsByMember: Record<string, SlotCandidate[]>
): SharedSlotsResult {
  const memberIds = Object.keys(slotsByMember);
  const countsByMember: Record<string, number> = {};
  let bottleneckMemberId: string | null = null;
  let minCount = Infinity;

  for (const id of memberIds) {
    const count = slotsByMember[id].length;
    countsByMember[id] = count;
    if (count < minCount) {
      minCount = count;
      bottleneckMemberId = id;
    }
  }

  if (memberIds.length === 0) {
    return { sharedSlots: [], countsByMember, bottleneckMemberId: null };
  }

  let shared = new Set(slotsByMember[memberIds[0]].map((s) => s.startMs));
  for (let i = 1; i < memberIds.length; i++) {
    const next = new Set(slotsByMember[memberIds[i]].map((s) => s.startMs));
    shared = new Set(Array.from(shared).filter((t) => next.has(t)));
  }

  const sharedSlots = Array.from(shared)
    .sort((a, b) => a - b)
    .map(formatSlot);

  return { sharedSlots, countsByMember, bottleneckMemberId };
}

/**
 * Format a compact human-readable availability summary for Tertius's ~150-token room card.
 */
export function summarizeFreeWindows(slots: SlotCandidate[], maxItems = 6): string {
  if (slots.length === 0) return "No open 45-min slots in the next 4 weeks";
  // Group contiguous start times into readable ranges (e.g. "Thu Dec 3 2:00-4:00 PM")
  const byDay = new Map<string, number[]>();
  for (const s of slots) {
    const dt = DateTime.fromMillis(s.startMs, { zone: COMPANY_TZ });
    const dayKey = dt.toFormat("ccc LLL d");
    const list = byDay.get(dayKey) ?? [];
    list.push(s.startMs);
    byDay.set(dayKey, list);
  }
  const parts: string[] = [];
  for (const [day, starts] of byDay.entries()) {
    if (parts.length >= maxItems) break;
    const first = DateTime.fromMillis(starts[0], { zone: COMPANY_TZ }).toFormat("h:mm a");
    const lastEnd = DateTime.fromMillis(starts[starts.length - 1] + CHAT_MS, {
      zone: COMPANY_TZ,
    }).toFormat("h:mm a");
    parts.push(`${day} (${first}–${lastEnd})`);
  }
  return parts.join("; ");
}

/**
 * True when `now` falls on Friday in America/New_York (used for weekly availability refresh nudges).
 */
export function isNyFriday(now: Date = new Date()): boolean {
  return DateTime.fromJSDate(now, { zone: COMPANY_TZ }).weekday === 5;
}
