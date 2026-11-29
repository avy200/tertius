/**
 * notifier.ts — Send-Only SMS Notifications & Verification Codes
 *
 * Behind a clean `Notifier` interface:
 * - Production: Telnyx SMS + Telnyx Verify
 * - Local dev: ConsoleNotifier (prints SMS & OTP code cleanly to server logs)
 *
 * Every outbound SMS enforces per-person rate limits (Invariant 7) and logs to `message_logs`.
 */

import crypto from "crypto";
import { getDb, schema } from "@/db";
import { checkSmsRateLimit } from "./redis";
import { eq, and, desc } from "drizzle-orm";

export interface Notifier {
  sendSms(personId: string, phone: string, template: string, text: string): Promise<{ sent: boolean; reason?: string }>;
  sendVerificationCode(phone: string): Promise<{ sent: boolean; devCode?: string }>;
  verifyCode(phone: string, code: string): Promise<boolean>;
}

function hashCode(code: string): string {
  const secret = process.env.SESSION_SECRET ?? "dev-secret";
  return crypto.createHmac("sha256", secret).update(code.trim()).digest("hex");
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

  async sendVerificationCode(phone: string) {
    // Deterministic-friendly 6-digit code logged to console in local dev
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const db = getDb();
    await db.insert(schema.otpCodes).values({
      phone,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      consumed: false,
    });
    console.log(`\n🔐 [DEV OTP -> ${phone}] Your Tertius sign-in code is: ${code}\n`);
    return { sent: true, devCode: process.env.NODE_ENV !== "production" ? code : undefined };
  }

  async verifyCode(phone: string, code: string) {
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.otpCodes)
      .where(and(eq(schema.otpCodes.phone, phone), eq(schema.otpCodes.consumed, false)))
      .orderBy(desc(schema.otpCodes.createdAt))
      .limit(1);

    const latest = rows[0];
    if (!latest || latest.expiresAt.getTime() < Date.now()) {
      return false;
    }
    if (latest.codeHash !== hashCode(code)) {
      return false;
    }
    await db
      .update(schema.otpCodes)
      .set({ consumed: true })
      .where(eq(schema.otpCodes.id, latest.id));
    return true;
  }
}

class TelnyxNotifier implements Notifier {
  private apiKey: string;
  private verifyProfileId: string;
  private fromNumber: string;

  constructor(apiKey: string, verifyProfileId: string, fromNumber: string) {
    this.apiKey = apiKey;
    this.verifyProfileId = verifyProfileId;
    this.fromNumber = fromNumber;
  }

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

  async sendVerificationCode(phone: string) {
    const res = await fetch("https://api.telnyx.com/v2/verifications/sms", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone_number: phone,
        verify_profile_id: this.verifyProfileId,
      }),
    });
    return { sent: res.ok };
  }

  async verifyCode(phone: string, code: string) {
    const res = await fetch(
      `https://api.telnyx.com/v2/verifications/by_phone_number/${encodeURIComponent(phone)}/actions/verify`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code,
          verify_profile_id: this.verifyProfileId,
        }),
      }
    );
    if (!res.ok) return false;
    const json = (await res.json()) as { data?: { response_code?: string } };
    return json.data?.response_code === "accepted";
  }
}

export function getNotifier(): Notifier {
  const apiKey = process.env.TELNYX_API_KEY;
  const verifyProfileId = process.env.TELNYX_VERIFY_PROFILE_ID;
  const fromNumber = process.env.TELNYX_FROM_NUMBER;

  if (apiKey && verifyProfileId && fromNumber) {
    return new TelnyxNotifier(apiKey, verifyProfileId, fromNumber);
  }
  return new ConsoleNotifier();
}
