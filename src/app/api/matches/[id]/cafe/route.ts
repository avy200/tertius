import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq, sql } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { getCalendarProvider } from "@/lib/google-calendar";
import { z } from "zod";

const BodySchema = z.object({
  cafeId: z.string().min(1),
});

export const POST = withUserAuth(
  async (req: Request, personId: string, context: { params: Promise<{ id: string }> }) => {
    try {
    const { id: matchId } = await context.params;
    const { cafeId } = BodySchema.parse(await req.json());
    const db = getDb();

    const matchRows = await db.select().from(schema.matches).where(eq(schema.matches.id, matchId)).limit(1);
    const match = matchRows[0];
    if (!match || !match.members.includes(personId)) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }

    // Spec: anyone in the group can change the cafe until 1 hour before the chat
    const bookingRows = await db
      .select()
      .from(schema.bookings)
      .where(eq(schema.bookings.matchId, matchId))
      .limit(1);
    if (bookingRows[0]) {
      const msUntil = bookingRows[0].slotUtc.getTime() - Date.now();
      if (msUntil < 60 * 60 * 1000) {
        return NextResponse.json(
          { error: "Cafe selection locks 1 hour before the chat." },
          { status: 409 }
        );
      }
    }

    const cafeRows = await db.select().from(schema.cafes).where(eq(schema.cafes.id, cafeId)).limit(1);
    if (!cafeRows[0]) {
      return NextResponse.json({ error: "Invalid cafe" }, { status: 400 });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(schema.matches)
        .set({ cafeId, cafeSetBy: personId, updatedAt: new Date() })
        .where(eq(schema.matches.id, matchId));

      // Increment ICS sequence number on every cafe change per spec
      await tx
        .update(schema.bookings)
        .set({ icsSequence: sql`${schema.bookings.icsSequence} + 1` })
        .where(eq(schema.bookings.matchId, matchId));
    });

    // Post-commit: update the Google Calendar event location so everyone's invite stays in sync
    if (match.googleEventId && match.googleEventOwnerId) {
      try {
        await getCalendarProvider().updateMatchEventLocation({
          ownerPersonId: match.googleEventOwnerId,
          eventId: match.googleEventId,
          location: `${cafeRows[0].name}, ${cafeRows[0].address}`,
        });
      } catch {
        // Non-fatal: DB & ICS sequence already updated
      }
    }

    return NextResponse.json({ ok: true, cafe: cafeRows[0] });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to set cafe" },
      { status: 400 }
    );
  }
});
