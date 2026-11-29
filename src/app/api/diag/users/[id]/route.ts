import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc, eq } from "drizzle-orm";
import { expandFreeSlots, CHAT_MS } from "@/lib/time";
import { getPersonSlotHolds } from "@/lib/redis";

/**
 * Diagnostics single user view — NEVER returns interview_turns (Privacy spec).
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const db = getDb();

  const [personRows, profiles, rules, exceptions, bookings, proposals, matches, messages] =
    await Promise.all([
      db.select().from(schema.persons).where(eq(schema.persons.id, id)).limit(1),
      db.select().from(schema.profiles).where(eq(schema.profiles.personId, id)).orderBy(desc(schema.profiles.version)).limit(1),
      db.select().from(schema.availabilityRules).where(eq(schema.availabilityRules.personId, id)),
      db.select().from(schema.availabilityExceptions).where(eq(schema.availabilityExceptions.personId, id)),
      db.select().from(schema.bookings).where(eq(schema.bookings.personId, id)),
      db.select().from(schema.proposals).where(eq(schema.proposals.status, "active")),
      db.select().from(schema.matches),
      db.select().from(schema.messageLogs).where(eq(schema.messageLogs.personId, id)).orderBy(desc(schema.messageLogs.sentAt)).limit(10),
    ]);

  const person = personRows[0];
  if (!person) return NextResponse.json({ error: "User not found" }, { status: 404 });

  const holds = await getPersonSlotHolds(id);
  const busy = [
    ...bookings.map((b) => ({ startMs: b.slotUtc.getTime(), endMs: b.slotUtc.getTime() + CHAT_MS })),
    ...holds.map((iso) => ({ startMs: Date.parse(iso), endMs: Date.parse(iso) + CHAT_MS })),
  ];
  const freeSlots = expandFreeSlots(rules, exceptions, busy);
  const liveProposal = proposals.find((p) => Object.keys(p.responses).includes(id)) ?? null;
  const pastPartners = Array.from(
    new Set(
      matches
        .filter((m) => m.members.includes(id) && (m.status === "confirmed" || m.status === "completed"))
        .flatMap((m) => m.members.filter((mId) => mId !== id))
    )
  );

  return NextResponse.json({
    person,
    profile: profiles[0] ?? null,
    freeSlotCount: freeSlots.length,
    freeSlots: freeSlots.slice(0, 20),
    liveProposal,
    holds,
    pastPartners,
    recentMessages: messages,
  });
}
