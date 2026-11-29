/**
 * auth.ts — Signed Session Cookies, Expiring Action Links & Diagnostics Auth
 */

import crypto from "crypto";
import { cookies } from "next/headers";

const SESSION_COOKIE = "tertius_session";

function getSecret(): string {
  return process.env.SESSION_SECRET ?? "dev-secret-change-in-production-min-32-chars";
}

interface TokenPayload {
  sub: string; // personId e.g. "p_001"
  exp: number; // epoch seconds
  scope?: string; // optional e.g. "proposal:prop_123"
}

export function signToken(personId: string, ttlSeconds = 7 * 24 * 3600, scope?: string): string {
  const payload: TokenPayload = {
    sub: personId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    ...(scope ? { scope } : {}),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac("sha256", getSecret()).update(encoded).digest("base64url");
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function buildSignedLink(path: string, personId: string, ttlSeconds = 48 * 3600): string {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const token = signToken(personId, ttlSeconds, path);
  const sep = path.includes("?") ? "&" : "?";
  return `${base}${path}${sep}t=${encodeURIComponent(token)}`;
}

export async function setSessionCookie(personId: string): Promise<void> {
  const token = signToken(personId, 30 * 24 * 3600);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSessionPersonId(request?: Request): Promise<string | null> {
  // 1. Check signed link token `?t=...` if present
  if (request) {
    const url = new URL(request.url);
    const linkToken = url.searchParams.get("t");
    if (linkToken) {
      const payload = verifyToken(linkToken);
      if (payload) return payload.sub;
    }
  }
  // 2. Check session cookie
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const payload = verifyToken(raw);
  return payload?.sub ?? null;
}

/**
 * Diagnostics API guard: off unless DIAG_ENABLED=true and Authorization: Bearer $DIAG_TOKEN matches.
 */
export function isDiagAuthorized(request: Request): { ok: boolean; status: number; error?: string } {
  if (process.env.DIAG_ENABLED !== "true") {
    return { ok: false, status: 404, error: "Diagnostics disabled" };
  }
  const expected = process.env.DIAG_TOKEN;
  if (!expected) {
    return { ok: false, status: 500, error: "DIAG_TOKEN not configured" };
  }
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || token !== expected) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  return { ok: true, status: 200 };
}
