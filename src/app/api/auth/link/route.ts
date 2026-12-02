import { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { signToken, verifyToken } from "@/lib/auth";

const SESSION_COOKIE = "tertius_session";

/**
 * GET /api/auth/link?t=<scopedToken>
 * Verifies a signed, scoped SMS action-link token, establishes an HttpOnly session
 * cookie on the response, and redirects straight to the token's internal scope path
 * (preventing open redirects and stripping the token from browser history).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const rawToken = url.searchParams.get("t") ?? "";
  const base = getEnv().appUrl.replace(/\/$/, "");

  const payload = rawToken ? verifyToken(rawToken) : null;
  const scope = payload?.scope;

  // Must be a valid scoped token pointing to an internal relative path (never //evil.com)
  if (!payload || !scope || !scope.startsWith("/") || scope.startsWith("//")) {
    return NextResponse.redirect(`${base}/`, 302);
  }

  const sessionToken = signToken(payload.sub, 30 * 24 * 3600);
  const res = NextResponse.redirect(`${base}${scope}`, 302);
  res.cookies.set(SESSION_COOKIE, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: getEnv().isProd,
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
  return res;
}
