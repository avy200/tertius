import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { getSessionPersonId } from "@/lib/auth";
import { z } from "zod";

const FeedbackSchema = z.object({
  matchId: z.string().min(1),
  spark: z.number().int().min(1).max(5),
  whoElse: z.array(z.string().min(1).max(80)).max(5).default([]),
  note: z.string().max(400).optional(),
});

export async function POST(req: Request) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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

    // Mark match completed once feedback arrives
    await db
      .update(schema.matches)
      .set({ status: "completed", updatedAt: new Date() })
      .where(eq(schema.matches.id, body.matchId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid feedback" },
      { status: 400 }
    );
  }
}
