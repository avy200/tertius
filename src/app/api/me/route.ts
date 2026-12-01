import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { desc, eq, inArray } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { getPersonGoogleCalendarStatus } from "@/lib/google-calendar";
import { formatSlot } from "@/lib/time";
import { z } from "zod";

const UpdateBasicsSchema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().min(1).max(80),
  team: z.string().trim().min(1).max(80),
  email: z.string().trim().email().optional(),
  seniority: z.enum(["junior", "mid", "senior", "exec"]).optional(),
});

export const GET = withUserAuth(async (_req, personId) => {
  const db = getDb();
  const [personRows, profileRows, rules, exceptions, allProposals, allMatches, allBookings, myIntros, allCafes, calendarStatus] =
    await Promise.all([
      db.select().from(schema.persons).where(eq(schema.persons.id, personId)).limit(1),
      db.select().from(schema.profiles).where(eq(schema.profiles.personId, personId)).orderBy(desc(schema.profiles.version)).limit(1),
      db.select().from(schema.availabilityRules).where(eq(schema.availabilityRules.personId, personId)),
      db.select().from(schema.availabilityExceptions).where(eq(schema.availabilityExceptions.personId, personId)),
      db.select().from(schema.proposals).where(eq(schema.proposals.status, "active")),
      db
        .select()
        .from(schema.matches)
        .where(inArray(schema.matches.status, ["confirmed", "completed"]))
        .orderBy(desc(schema.matches.createdAt)),
      db.select().from(schema.bookings).where(eq(schema.bookings.personId, personId)).orderBy(desc(schema.bookings.slotUtc)).limit(10),
      db.select().from(schema.intros).where(eq(schema.intros.recipientId, personId)),
      db.select().from(schema.cafes).where(eq(schema.cafes.active, true)),
      getPersonGoogleCalendarStatus(personId),
    ]);

  const person = personRows[0];
  if (!person) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  // Active proposal (NEVER reveal other members' names!)
  const myProposal = allProposals.find((p) => Object.keys(p.responses).includes(personId)) ?? null;
  const activeProposal = myProposal
    ? {
        id: myProposal.id,
        matchId: myProposal.matchId,
        slotUtc: myProposal.slotOptionsUtc[myProposal.currentSlotIndex],
        slotLabel: formatSlot(Date.parse(myProposal.slotOptionsUtc[myProposal.currentSlotIndex])).labelNy,
        myDecision: myProposal.responses[personId]?.decision ?? "pending",
        otherTimeCount: myProposal.responses[personId]?.otherTimeCount ?? 0,
        expiresAt: myProposal.expiresAt.toISOString(),
      }
    : null;

  // Confirmed / completed matches for this person
  const myMatches = allMatches
    .filter((m) => m.members.includes(personId) && (m.status === "confirmed" || m.status === "completed"))
    .map((m) => {
      const booking = allBookings.find((b) => b.matchId === m.id);
      const intro = myIntros.find((i) => i.matchId === m.id);
      const cafe = allCafes.find((c) => c.id === m.cafeId) ?? null;
      return {
        id: m.id,
        status: m.status,
        trioOrigin: m.trioOrigin,
        slotUtc: booking?.slotUtc.toISOString() ?? null,
        slotLabel: booking ? formatSlot(booking.slotUtc.getTime()).labelNy : null,
        cafe,
        introBody: intro?.body ?? null,
      };
    });

  return NextResponse.json({
    authenticated: true,
    person,
    profile: profileRows[0] ?? null,
    availabilityRules: rules,
    availabilityExceptions: exceptions,
    calendar: calendarStatus,
    activeProposal,
    matches: myMatches,
  });
});

export const PATCH = withUserAuth(async (req, personId) => {
  try {
    const body = UpdateBasicsSchema.parse(await req.json());
    const db = getDb();
    const [updated] = await db
      .update(schema.persons)
      .set({
        name: body.name,
        role: body.role,
        team: body.team,
        ...(body.email ? { email: body.email.toLowerCase() } : {}),
        ...(body.seniority ? { seniority: body.seniority } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.persons.id, personId))
      .returning();

    return NextResponse.json({ ok: true, person: updated });
  } catch (err) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ??
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "That email is already linked to another account." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not update profile basics" },
      { status: 400 }
    );
  }
});
