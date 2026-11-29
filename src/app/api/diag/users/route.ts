import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc } from "drizzle-orm";
import { DateTime } from "luxon";

export async function GET(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = getDb();
  const [persons, profiles, bookings, matches] = await Promise.all([
    db.select().from(schema.persons),
    db.select().from(schema.profiles).orderBy(desc(schema.profiles.version)),
    db.select().from(schema.bookings),
    db.select().from(schema.matches).orderBy(desc(schema.matches.createdAt)),
  ]);

  const now = new Date();
  const weekStart = DateTime.fromJSDate(now, { zone: "America/New_York" }).startOf("week").toMillis();
  const weekEnd = DateTime.fromJSDate(now, { zone: "America/New_York" }).endOf("week").toMillis();

  const users = persons.map((p) => {
    const approved = profiles.find((pr) => pr.personId === p.id && pr.approvedAt !== null);
    const chatsThisWeek = bookings.filter(
      (b) => b.personId === p.id && b.slotUtc.getTime() >= weekStart && b.slotUtc.getTime() <= weekEnd
    ).length;
    const lastMatch = matches.find((m) => m.members.includes(p.id));
    const waitingDays = Math.max(
      0,
      Math.round((now.getTime() - (p.waitingSince ?? p.createdAt).getTime()) / (24 * 3600_000))
    );

    return {
      id: p.id,
      name: p.name,
      team: p.team,
      role: p.role,
      status: p.status,
      optedIn: p.optedIn,
      profileApproved: Boolean(approved),
      profileVersion: approved?.version ?? null,
      chatsThisWeek,
      weeklyCap: 2,
      waitingDays,
      lastMatchId: lastMatch?.id ?? null,
      lastMatchStatus: lastMatch?.status ?? null,
    };
  });

  return NextResponse.json({ count: users.length, users });
}
