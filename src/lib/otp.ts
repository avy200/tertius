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

/**
 * Single Source of Truth for E.164 phone normalization (validates US NANP 10-digit numbers).
 */
export function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  // US / Canada NANP (+1 NXX-NXX-XXXX where N is 2-9)
  const usMatch = cleaned.match(/^(?:\+?1)?(\d{10})$/);
  if (usMatch) {
    const digits = usMatch[1];
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)) return null;
    return `+1${digits}`;
  }
  // Non-NANP international E.164
  if (/^\+[2-9]\d{6,14}$/.test(cleaned)) return cleaned;
  return null;
}

// Lightweight per-phone OTP throttle (max 4 requests per 15-min window) to guard open SMS sign-up
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_PER_WINDOW = 4;
const otpRequestLog = new Map<string, number[]>();

export function checkOtpRateLimit(phone: string, nowMs: number = Date.now()): boolean {
  const cutoff = nowMs - OTP_WINDOW_MS;
  const recent = (otpRequestLog.get(phone) ?? []).filter((t) => t > cutoff);
  if (recent.length >= OTP_MAX_PER_WINDOW) {
    otpRequestLog.set(phone, recent);
    return false;
  }
  recent.push(nowMs);
  otpRequestLog.set(phone, recent);
  return true;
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

export class TelnyxOtpVerifier implements OtpVerifier {
  constructor(
    private apiKey: string,
    private verifyProfileId: string,
    private fetchImpl: typeof fetch = fetch
  ) {}

  async sendVerificationCode(phone: string) {
    const res = await this.fetchImpl("https://api.telnyx.com/v2/verifications/sms", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone_number: phone,
        verify_profile_id: this.verifyProfileId,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    return { sent: res.ok };
  }

  async verifyCode(phone: string, code: string) {
    const res = await this.fetchImpl(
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
        signal: AbortSignal.timeout(10_000),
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
