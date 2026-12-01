import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { and, eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { canSubmitFeedback, isValidMatchTransition } from "@/lib/domain";
import { z } from "zod";

const FeedbackSchema = z.object({
  matchId: z.string().min(1),
  spark: z.number().int().min(1).max(5),
  whoElse: z.array(z.string().min(1).max(80)).max(5).default([]),
  note: z.string().max(400).optional(),
});

export const POST = withUserAuth(async (req, personId) => {
  try {
    const body = FeedbackSchema.parse(await req.json());
    const db = getDb();

    const matchRows = await db
      .select()
      .from(schema.matches)
      .where(eq(schema.matches.id, body.matchId))
      .limit(1);
    if (!matchRows[0] || !matchRows[0].members.includes(personId)) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }
    const match = matchRows[0];

    const bookingRows = await db
      .select({ slotUtc: schema.bookings.slotUtc })
      .from(schema.bookings)
      .where(and(eq(schema.bookings.matchId, body.matchId), eq(schema.bookings.personId, personId)))
      .limit(1);
    const slotMs = bookingRows[0]?.slotUtc.getTime() ?? 0;
    if (!canSubmitFeedback(match.status, Date.now(), slotMs)) {
      return NextResponse.json(
        { error: "Feedback opens once your coffee chat time arrives." },
        { status: 400 }
      );
    }

    await db
      .insert(schema.feedback)
      .values({
        matchId: body.matchId,
        personId,
        spark: body.spark,
        whoElse: body.whoElse,
        note: body.note,
      })
      .onConflictDoUpdate({
        target: [schema.feedback.matchId, schema.feedback.personId],
        set: {
          spark: body.spark,
          whoElse: body.whoElse,
          note: body.note,
        },
      });

    // Enforce state machine (Invariant 5): only confirmed matches transition to completed
    if (isValidMatchTransition(match.status, "completed", match.members.length, match.members.length)) {
      await db
        .update(schema.matches)
        .set({ status: "completed", updatedAt: new Date() })
        .where(and(eq(schema.matches.id, body.matchId), eq(schema.matches.status, "confirmed")));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid feedback" },
      { status: 400 }
    );
  }
});
