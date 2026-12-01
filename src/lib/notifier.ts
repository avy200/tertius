/**
 * notifier.ts — Send-Only Transactional SMS Notifications (DP3)
 *
 * Strictly outbound SMS with per-person rate limiting (Invariant 7) and audit logging.
 * OTP authentication lives separately in `src/lib/otp.ts`.
 */

import { getDb, schema } from "@/db";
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

class ConsoleNotifier implements Notifier {
  async sendSms(personId: string, phone: string, template: string, text: string) {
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

    const { smsText, hasLocalhostUrl } = sanitizeSmsTextForCarrier(text);
    if (hasLocalhostUrl) {
      console.log(`\n📱 [Textbelt Dev SMS -> ${phone} (${personId}) | ${template}]\n   Sent: ${smsText}\n   Full: ${text}\n`);
    }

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

    let ok = res.ok && parsed.success === true;

    // If Textbelt rejects URLs on an unverified key, immediately retry once with the URL stripped
    // so the real SMS still lands on the user's phone until Textbelt URL whitelisting is approved.
    if (!ok && typeof parsed.error === "string" && /url/i.test(parsed.error) && /https?:\/\//i.test(smsText)) {
      const noUrlText = smsText
        .replace(/\s*:?\s*https?:\/\/\S+/gi, " — open Tertius to view.")
        .trim();
      try {
        const retryRes = await this.fetchImpl("https://textbelt.com/text", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone, message: noUrlText, key: this.apiKey }),
          signal: AbortSignal.timeout(10_000),
        });
        const retryParsed = (await retryRes.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
        };
        if (retryRes.ok && retryParsed.success === true) {
          ok = true;
          parsed = retryParsed;
        }
      } catch {
        // fall through to failure log
      }
    }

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

export class TelnyxNotifier implements Notifier {
  constructor(
    private apiKey: string,
    private fromNumber: string,
    private fetchImpl: typeof fetch = fetch
  ) {}

  async sendSms(personId: string, phone: string, template: string, text: string) {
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

    const { smsText, hasLocalhostUrl } = sanitizeSmsTextForCarrier(text);
    if (hasLocalhostUrl) {
      console.log(`\n📱 [Telnyx Dev SMS -> ${phone} (${personId}) | ${template}]\n   Sent: ${smsText}\n   Full: ${text}\n`);
    }

    let res: Response;
    try {
      res = await this.fetchImpl("https://api.telnyx.com/v2/messages", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: this.fromNumber,
          to: phone,
          text: smsText,
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (err) {
      console.warn(
        `[TelnyxNotifier] Network error (${personId} / ${phone}):`,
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

    const ok = res.ok;
    if (!ok) {
      const errBody = await res.text().catch(() => "");
      console.warn(`[TelnyxNotifier] HTTP ${res.status} (${personId} / ${phone}): ${errBody.slice(0, 300)}`);
    }
    await db.insert(schema.messageLogs).values({
      personId,
      channel: "sms",
      template,
      bodyPreview: smsText.slice(0, 160),
      status: ok ? "sent" : "failed",
    });

    return { sent: ok, reason: ok ? undefined : `telnyx_${res.status}` };
  }
}

export function getNotifier(): Notifier {
  const { textbeltApiKey, telnyxApiKey, telnyxFromNumber } = getEnv();
  if (textbeltApiKey) {
    return new TextbeltNotifier(textbeltApiKey);
  }
  if (telnyxApiKey && telnyxFromNumber) {
    return new TelnyxNotifier(telnyxApiKey, telnyxFromNumber);
  }
  return new ConsoleNotifier();
}
