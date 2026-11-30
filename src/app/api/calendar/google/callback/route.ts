import { NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";
import {
  exchangeGoogleOAuthCode,
  savePersonGoogleTokens,
} from "@/lib/google-calendar";
import { getEnv } from "@/lib/env";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const appUrl = getEnv().appUrl;

  if (oauthError) {
    return NextResponse.redirect(`${appUrl}/availability?calendar=denied`);
  }

  if (!code || !state) {
    return NextResponse.redirect(`${appUrl}/availability?calendar=error`);
  }

  const payload = verifyToken(state, "/api/calendar/google/callback");
  if (!payload?.sub) {
    return NextResponse.redirect(`${appUrl}/availability?calendar=invalid_state`);
  }

  try {
    const tokens = await exchangeGoogleOAuthCode(code);
    await savePersonGoogleTokens(payload.sub, tokens);
    return NextResponse.redirect(`${appUrl}/availability?calendar=connected`);
  } catch (err) {
    console.error("[google-calendar-callback]", err);
    return NextResponse.redirect(`${appUrl}/availability?calendar=error`);
  }
}
