import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { getOtpVerifier } from "@/lib/otp";
import { z } from "zod";

const BodySchema = z.object({
  phone: z.string().min(7),
});

export async function POST(req: Request) {
  try {
    const body = BodySchema.parse(await req.json());
    const normalized = body.phone.trim();
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.phone, normalized))
      .limit(1);

    if (!rows[0]) {
      return NextResponse.json(
        { error: "Phone number not found on the company roster." },
        { status: 403 }
      );
    }

    const res = await getOtpVerifier().sendVerificationCode(normalized);
    return NextResponse.json({
      ok: res.sent,
      ...(res.devCode ? { devCode: res.devCode } : {}),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
