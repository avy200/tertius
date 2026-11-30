import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { getOtpVerifier } from "@/lib/otp";
import { setSessionCookie } from "@/lib/auth";
import { z } from "zod";

const BodySchema = z.object({
  phone: z.string().min(7),
  code: z.string().min(4).max(8),
});

export async function POST(req: Request) {
  try {
    const { phone, code } = BodySchema.parse(await req.json());
    const normalized = phone.trim();
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.phone, normalized))
      .limit(1);

    const person = rows[0];
    if (!person) {
      return NextResponse.json({ error: "Not on roster" }, { status: 403 });
    }

    const ok = await getOtpVerifier().verifyCode(normalized, code);
    if (!ok) {
      return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
    }

    await setSessionCookie(person.id);
    return NextResponse.json({ ok: true, personId: person.id, name: person.name });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
