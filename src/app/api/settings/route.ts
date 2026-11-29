import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { getSessionPersonId, clearSessionCookie } from "@/lib/auth";
import { z } from "zod";

const SettingsSchema = z.object({
  status: z.enum(["active", "paused", "opted_out"]),
  optedIn: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = SettingsSchema.parse(await req.json());
    const db = getDb();
    await db
      .update(schema.persons)
      .set({
        status: body.status,
        optedIn: body.optedIn ?? body.status !== "opted_out",
        updatedAt: new Date(),
      })
      .where(eq(schema.persons.id, personId));

    return NextResponse.json({ ok: true, status: body.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid settings" },
      { status: 400 }
    );
  }
}

/**
 * Privacy spec: opting out with deletion removes profile, transcripts, and intros,
 * and anonymizes their feedback (personId -> null).
 */
export async function DELETE(req: Request) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  await db.transaction(async (tx) => {
    await tx.delete(schema.profiles).where(eq(schema.profiles.personId, personId));
    await tx.delete(schema.interviewTurns).where(eq(schema.interviewTurns.personId, personId));
    await tx.delete(schema.intros).where(eq(schema.intros.recipientId, personId));
    await tx.delete(schema.availabilityRules).where(eq(schema.availabilityRules.personId, personId));
    await tx
      .delete(schema.availabilityExceptions)
      .where(eq(schema.availabilityExceptions.personId, personId));
    await tx
      .update(schema.feedback)
      .set({ personId: null })
      .where(eq(schema.feedback.personId, personId));
    await tx
      .update(schema.persons)
      .set({ status: "opted_out", optedIn: false, updatedAt: new Date() })
      .where(eq(schema.persons.id, personId));
  });

  await clearSessionCookie();
  return NextResponse.json({ ok: true, deleted: true });
}
