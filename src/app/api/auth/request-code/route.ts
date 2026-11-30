import { NextResponse } from "next/server";
import { checkOtpRateLimit, getOtpVerifier, normalizePhone } from "@/lib/otp";
import { z } from "zod";

const BodySchema = z.object({
  phone: z.string().min(7).max(24),
});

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

    if (!checkOtpRateLimit(normalized)) {
      return NextResponse.json(
        { error: "Too many code requests. Please wait a few minutes and try again." },
        { status: 429 }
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
