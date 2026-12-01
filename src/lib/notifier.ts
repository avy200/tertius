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

class TelnyxNotifier implements Notifier {
  constructor(
    private apiKey: string,
    private fromNumber: string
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

    // US mobile carriers silently drop SMS containing http://localhost links even when Telnyx returns 200.
    // In local dev, keep the real SMS carrier-safe and print the clickable local link to server logs.
    const hasLocalhostUrl = /https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\S*/i.test(text);
    const smsText = hasLocalhostUrl
      ? text
          .replace(
            /\s*:?\s*https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?\S*/gi,
            " — open Tertius to view."
          )
          .trim()
      : text;

    if (hasLocalhostUrl) {
      console.log(`\n📱 [Telnyx Dev SMS -> ${phone} (${personId}) | ${template}]\n   Sent: ${smsText}\n   Full: ${text}\n`);
    }

    let res: Response;
    try {
      res = await fetch("https://api.telnyx.com/v2/messages", {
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
  const { telnyxApiKey, telnyxFromNumber } = getEnv();
  if (telnyxApiKey && telnyxFromNumber) {
    return new TelnyxNotifier(telnyxApiKey, telnyxFromNumber);
  }
  return new ConsoleNotifier();
}
