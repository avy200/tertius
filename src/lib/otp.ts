/**
 * otp.ts — Roster SMS One-Time Code Verification (DP3 Auth)
 *
 * Separated from `notifier.ts` (transactional outbound SMS, DP5) to eliminate
 * the DP3 <-> DP5 coupling cycle.
 * - Production: Telnyx Verify API
 * - Local dev: DB-backed `otp_codes` with console logging
 */

import crypto from "crypto";
import { getDb, schema } from "@/db";
import { getEnv } from "./env";
import { constantTimeEqual } from "./auth";
import { eq, and, desc } from "drizzle-orm";

export interface OtpVerifier {
  sendVerificationCode(phone: string): Promise<{ sent: boolean; devCode?: string }>;
  verifyCode(phone: string, code: string): Promise<boolean>;
}

function hashCode(code: string): string {
  return crypto.createHmac("sha256", getEnv().sessionSecret).update(code.trim()).digest("hex");
}

class LocalOtpVerifier implements OtpVerifier {
  async sendVerificationCode(phone: string) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const db = getDb();
    await db.insert(schema.otpCodes).values({
      phone,
      codeHash: hashCode(code),
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      consumed: false,
    });
    console.log(`\n🔐 [DEV OTP -> ${phone}] Your Tertius sign-in code is: ${code}\n`);
    return { sent: true, devCode: !getEnv().isProd ? code : undefined };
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
    if (!constantTimeEqual(latest.codeHash, hashCode(code))) {
      return false;
    }
    await db
      .update(schema.otpCodes)
      .set({ consumed: true })
      .where(eq(schema.otpCodes.id, latest.id));
    return true;
  }
}

class TelnyxOtpVerifier implements OtpVerifier {
  constructor(
    private apiKey: string,
    private verifyProfileId: string
  ) {}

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

export function getOtpVerifier(): OtpVerifier {
  const { telnyxApiKey, telnyxVerifyProfileId } = getEnv();
  if (telnyxApiKey && telnyxVerifyProfileId) {
    return new TelnyxOtpVerifier(telnyxApiKey, telnyxVerifyProfileId);
  }
  return new LocalOtpVerifier();
}
