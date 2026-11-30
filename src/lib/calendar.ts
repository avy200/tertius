/**
 * calendar.ts — Client-safe Google, Outlook, and Apple (.ics) Add-to-Calendar links
 *
 * - Google & Outlook URLs are built at click/render time with the current cafe.
 * - Apple/others download `/api/ics/[matchId]` with stable `UID` and incrementing
 *   `SEQUENCE` so re-importing updates the existing event cleanly.
 * - Server-side Google OAuth + free/busy + invite APIs live in `src/lib/google-calendar.ts`.
 */

import { createEvent } from "ics";
import { CHAT_DURATION_MINUTES } from "./domain";

export interface CalendarEventInput {
  matchId: string;
  icsUid: string;
  icsSequence: number;
  startUtc: Date;
  title: string;
  description: string;
  location: string;
}

function formatGoogleUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

export function buildGoogleCalendarUrl(ev: CalendarEventInput): string {
  const endUtc = new Date(ev.startUtc.getTime() + CHAT_DURATION_MINUTES * 60_000);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${formatGoogleUtc(ev.startUtc)}/${formatGoogleUtc(endUtc)}`,
    details: ev.description,
    location: ev.location,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildOutlookCalendarUrl(ev: CalendarEventInput): string {
  const endUtc = new Date(ev.startUtc.getTime() + CHAT_DURATION_MINUTES * 60_000);
  const params = new URLSearchParams({
    subject: ev.title,
    startdt: ev.startUtc.toISOString(),
    enddt: endUtc.toISOString(),
    body: ev.description,
    location: ev.location,
  });
  return `https://outlook.office.com/calendar/deeplink/compose?${params.toString()}`;
}

export function buildIcsContent(ev: CalendarEventInput): string {
  const d = ev.startUtc;
  const { error, value } = createEvent({
    uid: ev.icsUid,
    sequence: ev.icsSequence,
    startInputType: "utc",
    startOutputType: "utc",
    start: [
      d.getUTCFullYear(),
      d.getUTCMonth() + 1,
      d.getUTCDate(),
      d.getUTCHours(),
      d.getUTCMinutes(),
    ],
    duration: { minutes: CHAT_DURATION_MINUTES },
    title: ev.title,
    description: ev.description,
    location: ev.location,
    status: "CONFIRMED",
    productId: "tertius//coffee-chat//EN",
  });

  if (error || !value) {
    throw new Error(`Failed to build ICS: ${error?.message ?? "unknown"}`);
  }
  return value;
}
