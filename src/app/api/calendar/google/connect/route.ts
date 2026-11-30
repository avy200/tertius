import { NextResponse } from "next/server";
import { signToken, withUserAuth } from "@/lib/auth";
import { buildGoogleOAuthUrl, isGoogleCalendarConfigured } from "@/lib/google-calendar";

export const GET = withUserAuth(async (_req, personId) => {
  if (!isGoogleCalendarConfigured()) {
    return NextResponse.json(
      { error: "Google Calendar OAuth is not configured on this server." },
      { status: 503 }
    );
  }
  const state = signToken(personId, 600, "/api/calendar/google/callback");
  const url = buildGoogleOAuthUrl(state);
  return NextResponse.redirect(url);
});
