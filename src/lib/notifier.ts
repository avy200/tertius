/**
 * notifier.ts — Send-Only Transactional SMS Notifications (DP3)
 *
 * Strictly outbound SMS with per-person rate limiting (Invariant 7) and audit logging.
 * OTP authentication lives separately in `src/lib/otp.ts`.
 */

import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { checkSmsRateLimit } from "./redis";
import { getEnv } from "./env";

export interface Notifier {
  sendSms(
    personId: string,
    phone: string,
    template: string,
    text: string
  ): Promise<{ sent: boolean; reason?: string }>;
}

/**
 * Fail-closed SMS compliance guard: never send outbound notifications to a member
 * who is paused, opted out, or deleted.
 */
async function canReceiveOutboundSms(personId: string): Promise<boolean> {
  const db = getDb();
  const [person] = await db
    .select({ status: schema.persons.status, optedIn: schema.persons.optedIn })
    .from(schema.persons)
    .where(eq(schema.persons.id, personId))
    .limit(1);
  return Boolean(person && person.status === "active" && person.optedIn);
}

class ConsoleNotifier implements Notifier {
  async sendSms(personId: string, phone: string, template: string, text: string) {
    if (!(await canReceiveOutboundSms(personId))) {
      console.warn(`[ConsoleNotifier] SUPPRESSED (${personId} / ${phone}): paused or opted out`);
      return { sent: false, reason: "opted_out_or_paused" };
    }
    const allowed = await checkSmsRateLimit(personId);
    const db = getDb();
    if (!allowed) {
      await db.insert(schema.messageLogs).values({
        personId,
        channel: "sms",
        template,
        bodyPreview: text.slice(0, 160),
        status: "rate_limited",
      });
      console.warn(`[ConsoleNotifier] RATE LIMITED (${personId} / ${phone}): ${text}`);
      return { sent: false, reason: "rate_limited" };
    }

    await db.insert(schema.messageLogs).values({
      personId,
      channel: "sms",
      template,
      bodyPreview: text.slice(0, 160),
      status: "sent",
    });
    console.log(`\n📱 [SMS -> ${phone} (${personId}) | ${template}]\n   ${text}\n`);
    return { sent: true };
  }
}

/**
 * US mobile carriers silently drop SMS containing http://localhost links.
 * In local dev, keep the real SMS carrier-safe while logging the full local link.
 */
export function sanitizeSmsTextForCarrier(text: string): {
  smsText: string;
  hasLocalhostUrl: boolean;
} {
  const hasLocalhostUrl = /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\S*/i.test(text);
  const smsText = hasLocalhostUrl
    ? text
        .replace(
          /\s*:?\s*https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\S*/gi,
          " — open Tertius to view."
        )
        .trim()
    : text;
  return { smsText, hasLocalhostUrl };
}

export class TextbeltNotifier implements Notifier {
  constructor(
    private apiKey: string,
    private fetchImpl: typeof fetch = fetch
  ) {}

  async sendSms(personId: string, phone: string, template: string, text: string) {
    if (!(await canReceiveOutboundSms(personId))) {
      console.warn(`[TextbeltNotifier] SUPPRESSED (${personId} / ${phone}): paused or opted out`);
      return { sent: false, reason: "opted_out_or_paused" };
    }
    const allowed = await checkSmsRateLimit(personId);
    const db = getDb();
    if (!allowed) {
      await db.insert(schema.messageLogs).values({
        personId,
        channel: "sms",
        template,
        bodyPreview: text.slice(0, 160),
        status: "rate_limited",
      });
      return { sent: false, reason: "rate_limited" };
    }

    // Never spend real Textbelt SMS credits on seeded 555 demo numbers
    if (/^\+1\d{3}555\d{4}$/.test(phone)) {
      console.log(`\n📱 [Textbelt Demo Skip -> ${phone} (${personId}) | ${template}]\n   ${text}\n`);
      return { sent: true };
    }

    // Strip URLs upfront for Textbelt (unverified keys reject URLs)
    const smsText = text
      .replace(/\s*:?\s*https?:\/\/\S+/gi, " — open Tertius to view.")
      .trim();

    let res: Response;
    try {
      res = await this.fetchImpl("https://textbelt.com/text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          message: smsText,
          key: this.apiKey,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      console.warn(
        `[TextbeltNotifier] Network error (${personId} / ${phone}):`,
        err instanceof Error ? err.message : String(err)
      );
      await db.insert(schema.messageLogs).values({
        personId,
        channel: "sms",
        template,
        bodyPreview: smsText.slice(0, 160),
        status: "failed",
      });
      return { sent: false, reason: "network_error" };
    }

    let parsed: { success?: boolean; error?: string; quotaRemaining?: number } = {};
    try {
      parsed = (await res.json()) as { success?: boolean; error?: string; quotaRemaining?: number };
    } catch {
      // ignore non-JSON body
    }

    const ok = res.ok && parsed.success === true;
    if (!ok) {
      console.warn(
        `[TextbeltNotifier] Failed (${personId} / ${phone}): HTTP ${res.status} ${parsed.error ?? ""}`
      );
    }
    await db.insert(schema.messageLogs).values({
      personId,
      channel: "sms",
      template,
      bodyPreview: smsText.slice(0, 160),
      status: ok ? "sent" : "failed",
    });

    return { sent: ok, reason: ok ? undefined : (parsed.error ?? `textbelt_${res.status}`) };
  }
}

export function getNotifier(): Notifier {
  const { textbeltApiKey } = getEnv();
  if (textbeltApiKey) {
    return new TextbeltNotifier(textbeltApiKey);
  }
  return new ConsoleNotifier();
}
