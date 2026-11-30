import { NextResponse } from "next/server";
import { withUserAuth } from "@/lib/auth";
import { disconnectPersonGoogleCalendar } from "@/lib/google-calendar";

export const POST = withUserAuth(async (_req, personId) => {
  await disconnectPersonGoogleCalendar(personId);
  return NextResponse.json({ ok: true, connected: false });
});
