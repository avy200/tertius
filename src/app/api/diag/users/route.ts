import { NextResponse } from "next/server";
import { withDiagAuth } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc } from "drizzle-orm";
import { MAX_WEEKLY_CHATS } from "@/lib/domain";
import { getCurrentNyWeekBounds, computeWaitingDays } from "@/lib/time";

export const GET = withDiagAuth(async () => {
  const db = getDb();
  const [persons, profiles, bookings, matches] = await Promise.all([
    db.select().from(schema.persons),
    db.select().from(schema.profiles).orderBy(desc(schema.profiles.version)),
    db.select().from(schema.bookings),
    db.select().from(schema.matches).orderBy(desc(schema.matches.createdAt)),
  ]);

  const now = new Date();
  const { startMs: weekStart, endMs: weekEnd } = getCurrentNyWeekBounds(now);

  const users = persons.map((p) => {
    const approved = profiles.find((pr) => pr.personId === p.id && pr.approvedAt !== null);
    const chatsThisWeek = bookings.filter(
      (b) => b.personId === p.id && b.slotUtc.getTime() >= weekStart && b.slotUtc.getTime() <= weekEnd
    ).length;
    const lastMatch = matches.find((m) => m.members.includes(p.id));
    const waitingDays = computeWaitingDays(p.waitingSince ?? p.createdAt, now);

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
      weeklyCap: MAX_WEEKLY_CHATS,
      waitingDays,
      lastMatchId: lastMatch?.id ?? null,
      lastMatchStatus: lastMatch?.status ?? null,
    };
  });

  return NextResponse.json({ count: users.length, users });
});
