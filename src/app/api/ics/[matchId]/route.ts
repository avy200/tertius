import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { and, eq, inArray } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { buildIcsContent } from "@/lib/calendar";

export const GET = withUserAuth(
  async (_req: Request, personId: string, context: { params: Promise<{ matchId: string }> }) => {
    const { matchId } = await context.params;
    const db = getDb();

    const matchRows = await db
      .select()
      .from(schema.matches)
      .where(eq(schema.matches.id, matchId))
      .limit(1);
    const match = matchRows[0];
    if (!match || match.status !== "confirmed" || !match.members.includes(personId)) {
      return NextResponse.json({ error: "Confirmed match not found" }, { status: 404 });
    }

    const bookingRows = await db
      .select()
      .from(schema.bookings)
      .where(and(eq(schema.bookings.matchId, matchId), eq(schema.bookings.personId, personId)))
      .limit(1);
    const booking = bookingRows[0];
    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    const memberRows = await db
      .select()
      .from(schema.persons)
      .where(inArray(schema.persons.id, match.members));

    let location = "Near Herald Square";
    if (match.cafeId) {
      const cafeRows = await db
        .select()
        .from(schema.cafes)
        .where(eq(schema.cafes.id, match.cafeId))
        .limit(1);
      if (cafeRows[0]) {
        location = `${cafeRows[0].name} — ${cafeRows[0].address}`;
      }
    }

    const names = memberRows.map((m) => m.name).join(" & ");
    const icsText = buildIcsContent({
      matchId,
      icsUid: booking.icsUid,
      icsSequence: booking.icsSequence,
      startUtc: booking.slotUtc,
      title: `Tertius Coffee: ${names}`,
      description: `45-minute cross-disciplinary coffee chat arranged by Tertius.\nOpen your personal intro note in the Tertius dashboard.`,
      location,
    });

    return new NextResponse(icsText, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="tertius-${matchId}.ics"`,
      },
    });
  }
);
