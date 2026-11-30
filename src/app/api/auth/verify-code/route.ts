import crypto from "crypto";
import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { getOtpVerifier } from "@/lib/otp";
import { setSessionCookie } from "@/lib/auth";
import { z } from "zod";

const BodySchema = z.object({
  phone: z.string().min(7).max(24),
  code: z.string().min(4).max(8),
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
    const { phone, code } = BodySchema.parse(await req.json());
    const normalized = normalizePhone(phone);
    if (!normalized) {
      return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
    }

    const ok = await getOtpVerifier().verifyCode(normalized, code.trim());
    if (!ok) {
      return NextResponse.json({ error: "Invalid or expired code" }, { status: 401 });
    }

    const db = getDb();
    const rows = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.phone, normalized))
      .limit(1);

    let person = rows[0];
    let isNewUser = false;

    if (!person) {
      const id = `p_${crypto.randomBytes(5).toString("hex")}`;
      const [created] = await db
        .insert(schema.persons)
        .values({
          id,
          name: "",
          email: `${id}@pending.tertius.local`,
          phone: normalized,
          role: "",
          team: "",
          seniority: "mid",
          status: "active",
          optedIn: true,
        })
        .returning();
      person = created;
      isNewUser = true;
    }

    await setSessionCookie(person.id);
    return NextResponse.json({
      ok: true,
      personId: person.id,
      name: person.name,
      isNewUser: isNewUser || !person.name,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid request" },
      { status: 400 }
    );
  }
}
