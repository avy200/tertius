/**
 * notifier.ts — Send-Only Transactional SMS Notifications (DP5)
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

    const res = await fetch("https://api.telnyx.com/v2/messages", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: this.fromNumber,
        to: phone,
        text,
      }),
    });

    const ok = res.ok;
    await db.insert(schema.messageLogs).values({
      personId,
      channel: "sms",
      template,
      bodyPreview: text.slice(0, 160),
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
