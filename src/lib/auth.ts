/**
 * auth.ts — Signed Session Cookies, Scoped Expiring Action Links & Route Auth Wrappers
 */

import crypto from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getEnv } from "./env";

const SESSION_COOKIE = "tertius_session";

interface TokenPayload {
  sub: string; // personId e.g. "p_001"
  exp: number; // epoch seconds
  scope?: string; // path prefix for scoped SMS action links
}

export function constantTimeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function signToken(personId: string, ttlSeconds = 7 * 24 * 3600, scope?: string): string {
  const payload: TokenPayload = {
    sub: personId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    ...(scope ? { scope } : {}),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getEnv().sessionSecret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string, requiredPath?: string): TokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getEnv().sessionSecret)
    .update(encoded)
    .digest("base64url");
  if (!constantTimeEqual(sig, expected)) {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as TokenPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (payload.scope && requiredPath && payload.scope !== requiredPath) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function buildSignedLink(path: string, personId: string, ttlSeconds = 48 * 3600): string {
  const base = getEnv().appUrl;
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
    secure: getEnv().isProd,
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getSessionPersonId(request?: Request): Promise<string | null> {
  if (request) {
    const url = new URL(request.url);
    const linkToken = url.searchParams.get("t");
    if (linkToken) {
      const payload = verifyToken(linkToken, url.pathname);
      if (payload) return payload.sub;
    }
  }
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const payload = verifyToken(raw);
  return payload?.sub ?? null;
}

export function isDiagAuthorized(request: Request): { ok: boolean; status: number; error?: string } {
  const env = getEnv();
  if (!env.diagEnabled) {
    return { ok: false, status: 404, error: "Diagnostics disabled" };
  }
  if (!env.diagToken) {
    return { ok: false, status: 500, error: "DIAG_TOKEN not configured" };
  }
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || !constantTimeEqual(token, env.diagToken)) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  return { ok: true, status: 200 };
}

/**
 * Canonical Diagnostics route wrapper (enforced by architecture.spec.ts on all /api/diag/** routes).
 */
export function withDiagAuth<TCtx = unknown>(
  handler: (req: Request, ctx: TCtx) => Promise<Response>
) {
  return async (req: Request, ctx: TCtx): Promise<Response> => {
    const auth = isDiagAuthorized(req);
    if (!auth.ok) {
      return NextResponse.json({ error: auth.error }, { status: auth.status });
    }
    return handler(req, ctx);
  };
}

/**
 * Canonical participant session wrapper for authenticated user routes.
 */
export function withUserAuth<TCtx = unknown>(
  handler: (req: Request, personId: string, ctx: TCtx) => Promise<Response>
) {
  return async (req: Request, ctx: TCtx): Promise<Response> => {
    const personId = await getSessionPersonId(req);
    if (!personId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return handler(req, personId, ctx);
  };
}
