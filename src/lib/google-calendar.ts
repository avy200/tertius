/**
 * google-calendar.ts — Google Workspace Calendar OAuth + Free/Busy + Invites (DP2, server-only)
 *
 * - Minimal Google OAuth scopes:
 *     1. `calendar.freebusy` — opaque busy timestamps only (never event titles or attendees)
 *     2. `calendar.events`   — create confirmed coffee invite & update location when cafe is chosen
 *     3. `userinfo.email`    — display which Workspace email is connected
 * - OAuth tokens are encrypted at rest with AES-256-GCM before writing to `google_calendar_tokens`.
 * - Separated from client-safe `src/lib/calendar.ts` (URL/ICS builders) so client bundles never pull `@/db`.
 */

import crypto from "crypto";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";
import { CHAT_DURATION_MINUTES, type TimeInterval } from "./domain";
import { getEnv } from "./env";

export const GOOGLE_CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/userinfo.email",
];

// ---------------------------------------------------------------------------
// 1. AES-256-GCM Token Encryption at Rest
// ---------------------------------------------------------------------------

function deriveAesKey(): Buffer {
  return crypto
    .createHash("sha256")
    .update(getEnv().calendarEncryptionKey)
    .digest();
}

export function encryptCalendarToken(plaintext: string): string {
  const key = deriveAesKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptCalendarToken(encoded: string): string {
  const parts = encoded.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted calendar token");
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveAesKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64url")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64url")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

// ---------------------------------------------------------------------------
// 2. Google OAuth Helpers & Token Persistence
// ---------------------------------------------------------------------------

export function isGoogleCalendarConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.googleClientId && env.googleClientSecret);
}

export function buildGoogleOAuthUrl(state: string): string {
  const env = getEnv();
  if (!env.googleClientId) {
    throw new Error("GOOGLE_CLIENT_ID is not configured");
  }
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: env.googleRedirectUri,
    response_type: "code",
    scope: GOOGLE_CALENDAR_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface GoogleTokenExchangeResult {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scopes: string;
  googleEmail: string;
}

export async function exchangeGoogleOAuthCode(code: string): Promise<GoogleTokenExchangeResult> {
  const env = getEnv();
  if (!env.googleClientId || !env.googleClientSecret) {
    throw new Error("Google Calendar OAuth is not configured");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      redirect_uri: env.googleRedirectUri,
      grant_type: "authorization_code",
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`Google token exchange failed (${tokenRes.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    scope?: string;
  };

  if (!data.access_token || !data.refresh_token) {
    throw new Error("Google did not return a refresh token; revoke prior grant and retry");
  }

  const infoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${data.access_token}` },
  });
  const info = infoRes.ok ? ((await infoRes.json()) as { email?: string }) : {};

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    expiresAt: new Date(Date.now() + (data.expires_in ?? 3600) * 1000),
    scopes: data.scope ?? GOOGLE_CALENDAR_SCOPES.join(" "),
    googleEmail: info.email ?? "connected",
  };
}

export async function savePersonGoogleTokens(
  personId: string,
  tokens: GoogleTokenExchangeResult
): Promise<void> {
  const db = getDb();
  const now = new Date();
  await db
    .insert(schema.googleCalendarTokens)
    .values({
      personId,
      googleEmail: tokens.googleEmail,
      accessTokenEnc: encryptCalendarToken(tokens.accessToken),
      refreshTokenEnc: encryptCalendarToken(tokens.refreshToken),
      expiresAt: tokens.expiresAt,
      scopes: tokens.scopes,
      syncStatus: "connected",
      lastSyncedAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: schema.googleCalendarTokens.personId,
      set: {
        googleEmail: tokens.googleEmail,
        accessTokenEnc: encryptCalendarToken(tokens.accessToken),
        refreshTokenEnc: encryptCalendarToken(tokens.refreshToken),
        expiresAt: tokens.expiresAt,
        scopes: tokens.scopes,
        syncStatus: "connected",
        lastSyncedAt: now,
        updatedAt: now,
      },
    });
}

export async function disconnectPersonGoogleCalendar(personId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(schema.googleCalendarTokens)
    .where(eq(schema.googleCalendarTokens.personId, personId));
}

export interface PersonCalendarStatus {
  configured: boolean;
  connected: boolean;
  googleEmail: string | null;
  syncStatus: "connected" | "revoked" | "error" | null;
  lastSyncedAt: string | null;
}

export async function getPersonGoogleCalendarStatus(
  personId: string
): Promise<PersonCalendarStatus> {
  const configured = isGoogleCalendarConfigured();
  const db = getDb();
  const rows = await db
    .select({
      googleEmail: schema.googleCalendarTokens.googleEmail,
      syncStatus: schema.googleCalendarTokens.syncStatus,
      lastSyncedAt: schema.googleCalendarTokens.lastSyncedAt,
    })
    .from(schema.googleCalendarTokens)
    .where(eq(schema.googleCalendarTokens.personId, personId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return {
      configured,
      connected: false,
      googleEmail: null,
      syncStatus: null,
      lastSyncedAt: null,
    };
  }
  return {
    configured,
    connected: row.syncStatus === "connected",
    googleEmail: row.googleEmail,
    syncStatus: row.syncStatus,
    lastSyncedAt: row.lastSyncedAt?.toISOString() ?? null,
  };
}

async function getValidAccessToken(personId: string): Promise<string | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(schema.googleCalendarTokens)
    .where(eq(schema.googleCalendarTokens.personId, personId))
    .limit(1);

  const row = rows[0];
  if (!row || row.syncStatus === "revoked") return null;

  if (row.expiresAt.getTime() > Date.now() + 2 * 60_000) {
    return decryptCalendarToken(row.accessTokenEnc);
  }

  const env = getEnv();
  if (!env.googleClientId || !env.googleClientSecret) return null;

  const refreshToken = decryptCalendarToken(row.refreshTokenEnc);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.googleClientId,
      client_secret: env.googleClientSecret,
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    const nextStatus = errBody.includes("invalid_grant") ? "revoked" : "error";
    await db
      .update(schema.googleCalendarTokens)
      .set({ syncStatus: nextStatus, updatedAt: new Date() })
      .where(eq(schema.googleCalendarTokens.personId, personId));
    return null;
  }

  const data = (await res.json()) as { access_token: string; expires_in: number };
  const newExpiresAt = new Date(Date.now() + (data.expires_in ?? 3600) * 1000);
  await db
    .update(schema.googleCalendarTokens)
    .set({
      accessTokenEnc: encryptCalendarToken(data.access_token),
      expiresAt: newExpiresAt,
      syncStatus: "connected",
      updatedAt: new Date(),
    })
    .where(eq(schema.googleCalendarTokens.personId, personId));

  return data.access_token;
}

// ---------------------------------------------------------------------------
// 3. CalendarProvider Interface & GoogleCalendarProvider
// ---------------------------------------------------------------------------

export interface CreateMatchEventInput {
  memberIds: string[];
  attendeeEmails: string[];
  startUtc: Date;
  title: string;
  description: string;
  location: string;
}

export interface CalendarProvider {
  getFreeBusy(personId: string, timeMin: Date, timeMax: Date): Promise<TimeInterval[] | null>;
  createMatchEvent(
    input: CreateMatchEventInput
  ): Promise<{ eventId: string; ownerPersonId: string } | null>;
  updateMatchEventLocation(opts: {
    ownerPersonId: string;
    eventId: string;
    location: string;
  }): Promise<boolean>;
}

class GoogleCalendarProvider implements CalendarProvider {
  async getFreeBusy(
    personId: string,
    timeMin: Date,
    timeMax: Date
  ): Promise<TimeInterval[] | null> {
    if (!isGoogleCalendarConfigured()) return null;
    const accessToken = await getValidAccessToken(personId);
    if (!accessToken) return null;

    const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        timeMin: timeMin.toISOString(),
        timeMax: timeMax.toISOString(),
        items: [{ id: "primary" }],
      }),
    });

    if (!res.ok) {
      const db = getDb();
      await db
        .update(schema.googleCalendarTokens)
        .set({ syncStatus: res.status === 401 ? "revoked" : "error", updatedAt: new Date() })
        .where(eq(schema.googleCalendarTokens.personId, personId));
      return null;
    }

    const payload = (await res.json()) as {
      calendars?: {
        primary?: {
          busy?: Array<{ start: string; end: string }>;
        };
      };
    };

    const busy = payload.calendars?.primary?.busy ?? [];
    const intervals: TimeInterval[] = [];
    for (const b of busy) {
      const startMs = Date.parse(b.start);
      const endMs = Date.parse(b.end);
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
        intervals.push({ startMs, endMs });
      }
    }

    const db = getDb();
    await db
      .update(schema.googleCalendarTokens)
      .set({ lastSyncedAt: new Date(), syncStatus: "connected", updatedAt: new Date() })
      .where(eq(schema.googleCalendarTokens.personId, personId));

    return intervals;
  }

  async createMatchEvent(
    input: CreateMatchEventInput
  ): Promise<{ eventId: string; ownerPersonId: string } | null> {
    if (!isGoogleCalendarConfigured()) return null;

    let ownerPersonId: string | null = null;
    let accessToken: string | null = null;
    for (const pid of input.memberIds) {
      const tok = await getValidAccessToken(pid);
      if (tok) {
        ownerPersonId = pid;
        accessToken = tok;
        break;
      }
    }
    if (!ownerPersonId || !accessToken) return null;

    const endUtc = new Date(input.startUtc.getTime() + CHAT_DURATION_MINUTES * 60_000);
    const res = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?sendUpdates=all",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          summary: input.title,
          description: input.description,
          location: input.location,
          start: { dateTime: input.startUtc.toISOString(), timeZone: "America/New_York" },
          end: { dateTime: endUtc.toISOString(), timeZone: "America/New_York" },
          attendees: input.attendeeEmails.map((email) => ({ email })),
          reminders: { useDefault: true },
        }),
      }
    );

    if (!res.ok) return null;
    const created = (await res.json()) as { id?: string };
    if (!created.id) return null;
    return { eventId: created.id, ownerPersonId };
  }

  async updateMatchEventLocation(opts: {
    ownerPersonId: string;
    eventId: string;
    location: string;
  }): Promise<boolean> {
    if (!isGoogleCalendarConfigured()) return false;
    const accessToken = await getValidAccessToken(opts.ownerPersonId);
    if (!accessToken) return false;

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(opts.eventId)}?sendUpdates=all`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ location: opts.location }),
      }
    );

    return res.ok;
  }
}

let activeProvider: CalendarProvider = new GoogleCalendarProvider();

export function getCalendarProvider(): CalendarProvider {
  return activeProvider;
}

export function setCalendarProviderForTesting(provider: CalendarProvider | null): void {
  activeProvider = provider ?? new GoogleCalendarProvider();
}
