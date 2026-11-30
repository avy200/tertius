import { NextResponse } from "next/server";
import { getOtpVerifier } from "@/lib/otp";
import { z } from "zod";

const BodySchema = z.object({
  phone: z.string().min(7).max(24),
});

function normalizePhone(raw: string): string | null {
  const cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (/^\+\d{7,15}$/.test(cleaned)) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `+1${cleaned}`;
  if (/^1\d{10}$/.test(cleaned)) return `+${cleaned}`;
  return null;
}

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const normalized = normalizePhone(body.phone);
    if (!normalized) {
      return NextResponse.json(
        { error: "Enter a valid phone number (e.g. +1 646 415 2245)." },
        { status: 400 }
      );
    }

    const res = await getOtpVerifier().sendVerificationCode(normalized);
    return NextResponse.json({
      ok: res.sent,
      phone: normalized,
      ...(res.devCode ? { devCode: res.devCode } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
