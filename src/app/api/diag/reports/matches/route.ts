import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";

export async function GET(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const url = new URL(req.url);
  const fromMs = url.searchParams.get("from") ? Date.parse(url.searchParams.get("from")!) : 0;
  const toMs = url.searchParams.get("to") ? Date.parse(url.searchParams.get("to")!) : Date.now() + 86400_000;

  const db = getDb();
  const [allMatches, allProposals, allFeedback] = await Promise.all([
    db.select().from(schema.matches),
    db.select().from(schema.proposals),
    db.select().from(schema.feedback),
  ]);

  const inRange = allMatches.filter(
    (m) => m.createdAt.getTime() >= fromMs && m.createdAt.getTime() <= toMs
  );

  const counts = { proposed: 0, scheduling: 0, confirmed: 0, completed: 0, failed: 0 };
  let pairs = 0;
  let trios = 0;
  for (const m of inRange) {
    counts[m.status] += 1;
    if (m.members.length === 3) trios += 1;
    else pairs += 1;
  }

  const confirmedProps = allProposals.filter((p) => p.status === "confirmed");
  const avgConfirmHours =
    confirmedProps.length > 0
      ? Number(
          (
            confirmedProps.reduce((sum, p) => sum + (p.updatedAt.getTime() - p.createdAt.getTime()), 0) /
            confirmedProps.length /
            3600_000
          ).toFixed(2)
        )
      : null;

  const avgSpark =
    allFeedback.length > 0
      ? Number((allFeedback.reduce((s, f) => s + f.spark, 0) / allFeedback.length).toFixed(2))
      : null;

  const whoElseCount = allFeedback.reduce((s, f) => s + f.whoElse.length, 0);

  return NextResponse.json({
    total: inRange.length,
    counts,
    acceptanceRate:
      inRange.length > 0
        ? Number((((counts.confirmed + counts.completed) / inRange.length) * 100).toFixed(1))
        : null,
    avgHoursToConfirm: avgConfirmHours,
    pairsVsTrios: { pairs, trios },
    spark: { responses: allFeedback.length, average: avgSpark },
    whoElseSuggestions: whoElseCount,
  });
}
