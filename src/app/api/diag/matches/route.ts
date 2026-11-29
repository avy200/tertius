import { NextResponse } from "next/server";
import { withDiagAuth } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc, eq } from "drizzle-orm";
import type { MatchStatus } from "@/lib/domain";

export const GET = withDiagAuth(async (req: Request) => {

  const url = new URL(req.url);
  const statusFilter = url.searchParams.get("status") as MatchStatus | null;
  const db = getDb();

  const matchRows = statusFilter
    ? await db.select().from(schema.matches).where(eq(schema.matches.status, statusFilter)).orderBy(desc(schema.matches.createdAt))
    : await db.select().from(schema.matches).orderBy(desc(schema.matches.createdAt));

  const bookings = await db.select().from(schema.bookings);

  const items = matchRows.map((m) => {
    const b = bookings.find((bk) => bk.matchId === m.id);
    return {
      id: m.id,
      members: m.members,
      status: m.status,
      trioOrigin: m.trioOrigin,
      slotUtc: b?.slotUtc.toISOString() ?? null,
      cafeId: m.cafeId,
      rationale: m.rationale,
      createdByRun: m.createdByRun,
      createdAt: m.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ count: items.length, matches: items });
});
