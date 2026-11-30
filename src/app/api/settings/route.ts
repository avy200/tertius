import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { withUserAuth, clearSessionCookie } from "@/lib/auth";
import { releaseSlotHold } from "@/lib/redis";
import { z } from "zod";

const SettingsSchema = z.object({
  status: z.enum(["active", "paused", "opted_out"]),
  optedIn: z.boolean().optional(),
});

export const PATCH = withUserAuth(async (req, personId) => {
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
});

/**
 * Privacy spec: opting out with deletion removes profile, transcripts, and intros,
 * and anonymizes their feedback (personId -> null).
 */
export const DELETE = withUserAuth(async (_req, personId) => {
  const db = getDb();
  const holdsToRelease: Array<{ personId: string; slotUtc: string }> = [];

  await db.transaction(async (tx) => {
    // Fail any active proposals involving this person so counterparties aren't stranded
    const activeProps = await tx
      .select()
      .from(schema.proposals)
      .where(eq(schema.proposals.status, "active"));
    const now = new Date();
    for (const prop of activeProps) {
      const memberIds = Object.keys(prop.responses);
      if (!memberIds.includes(personId)) continue;
      await tx
        .update(schema.proposals)
        .set({ status: "passed", updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));
      await tx
        .update(schema.matches)
        .set({ status: "failed", updatedAt: now })
        .where(eq(schema.matches.id, prop.matchId));
      const slotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
      if (slotUtc) {
        for (const pid of memberIds) {
          holdsToRelease.push({ personId: pid, slotUtc });
        }
      }
    }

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
      .set({ status: "opted_out", optedIn: false, updatedAt: now })
      .where(eq(schema.persons.id, personId));
  });

  for (const h of holdsToRelease) {
    await releaseSlotHold(h.personId, h.slotUtc);
  }

  await clearSessionCookie();
  return NextResponse.json({ ok: true, deleted: true });
});
