/**
 * redis.ts — Short-lived state (Upstash Redis in prod, in-memory fallback in local dev)
 *
 * Holds ONLY rebuildable short-lived state:
 * - Run debounce lock (SET NX, 60s TTL)
 * - Proposal soft slot holds (with TTL)
 * - Per-person SMS rate-limit counters
 * - Cached digested snapshot
 */

import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { isWithinNotificationLimit } from "./domain";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();
const memoryRateCounts = new Map<string, { count: number; resetAt: number }>();

let _redis: Redis | null | undefined;
let _smsRatelimit: Ratelimit | null = null;

export function getRedis(): Redis | null {
  if (_redis !== undefined) return _redis;
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    _redis = new Redis({ url, token });
    _smsRatelimit = new Ratelimit({
      redis: _redis,
      limiter: Ratelimit.slidingWindow(6, "24 h"),
      prefix: "tertius:sms:rl",
    });
  } else {
    _redis = null;
  }
  return _redis;
}

export async function pingRedis(): Promise<{ ok: boolean; mode: "upstash" | "memory" }> {
  const r = getRedis();
  if (!r) return { ok: true, mode: "memory" };
  try {
    await r.ping();
    return { ok: true, mode: "upstash" };
  } catch {
    return { ok: false, mode: "upstash" };
  }
}

/**
 * Debounce lock for headless Tertius runs (SET NX, 60-second expiry).
 * Returns true if lock acquired, false if a burst is already debounced.
 */
export async function acquireRunDebounceLock(ttlSeconds = 60): Promise<boolean> {
  const key = "tertius:run:debounce";
  const r = getRedis();
  if (r) {
    const res = await r.set(key, String(Date.now()), { nx: true, ex: ttlSeconds });
    return res === "OK";
  }
  const now = Date.now();
  const existing = memoryStore.get(key);
  if (existing && existing.expiresAt > now) {
    return false;
  }
  memoryStore.set(key, { value: String(now), expiresAt: now + ttlSeconds * 1000 });
  return true;
}

/**
 * Soft slot hold for a pending proposal (48h default expiry).
 */
export async function setSlotHold(
  personId: string,
  slotUtc: string,
  proposalId: string,
  ttlSeconds = 48 * 3600
): Promise<void> {
  const key = `tertius:hold:${personId}:${slotUtc}`;
  const r = getRedis();
  if (r) {
    await r.set(key, proposalId, { ex: ttlSeconds });
    return;
  }
  memoryStore.set(key, { value: proposalId, expiresAt: Date.now() + ttlSeconds * 1000 });
}

export async function releaseSlotHold(personId: string, slotUtc: string): Promise<void> {
  const key = `tertius:hold:${personId}:${slotUtc}`;
  const r = getRedis();
  if (r) {
    await r.del(key);
    return;
  }
  memoryStore.delete(key);
}

export async function getPersonSlotHolds(personId: string): Promise<string[]> {
  const prefix = `tertius:hold:${personId}:`;
  const r = getRedis();
  if (r) {
    const keys = await r.keys(`${prefix}*`);
    return keys.map((k) => k.slice(prefix.length));
  }
  const now = Date.now();
  const held: string[] = [];
  for (const [k, v] of memoryStore.entries()) {
    if (k.startsWith(prefix) && v.expiresAt > now) {
      held.push(k.slice(prefix.length));
    }
  }
  return held;
}

/**
 * Per-person SMS rate limit (Invariant 7: max 6 texts per 24h window).
 */
export async function checkSmsRateLimit(personId: string, maxPerDay = 6): Promise<boolean> {
  getRedis();
  if (_smsRatelimit) {
    const { success } = await _smsRatelimit.limit(personId);
    return success;
  }
  const now = Date.now();
  const entry = memoryRateCounts.get(personId);
  if (!entry || entry.resetAt <= now) {
    memoryRateCounts.set(personId, { count: 1, resetAt: now + 24 * 3600 * 1000 });
    return true;
  }
  if (!isWithinNotificationLimit(entry.count, maxPerDay)) {
    return false;
  }
  entry.count += 1;
  return true;
}
