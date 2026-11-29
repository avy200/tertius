import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc } from "drizzle-orm";
import { runTertiusMatching } from "@/lib/tertius/runner";

export async function GET(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const db = getDb();
  const runs = await db
    .select()
    .from(schema.agentRuns)
    .orderBy(desc(schema.agentRuns.createdAt))
    .limit(25);

  return NextResponse.json({
    runs: runs.map((r) => ({
      id: r.id,
      trigger: r.trigger,
      promptVersion: r.promptVersion,
      model: r.model,
      snapshotHash: r.snapshotHash,
      costUsd: r.costUsd,
      actionsExecutedCount: r.actionsExecuted.length,
      actionsRejectedCount: r.actionsRejected.length,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

/**
 * Manually trigger a Tertius matching run (supports dryRun via body).
 */
export async function POST(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const body = (await req.json().catch(() => ({}))) as {
      trigger?: string;
      dryRun?: boolean;
      bypassDebounce?: boolean;
    };
    const res = await runTertiusMatching({
      trigger: body.trigger ?? "diag_manual",
      dryRun: body.dryRun ?? false,
      bypassDebounce: body.bypassDebounce ?? true,
    });
    return NextResponse.json(res);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Run failed" },
      { status: 500 }
    );
  }
}
