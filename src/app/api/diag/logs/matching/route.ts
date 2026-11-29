import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc, gte } from "drizzle-orm";

export async function GET(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const url = new URL(req.url);
  const since = url.searchParams.get("since")
    ? new Date(url.searchParams.get("since")!)
    : new Date(Date.now() - 14 * 24 * 3600_000);

  const db = getDb();
  const [runs, notes] = await Promise.all([
    db.select().from(schema.agentRuns).where(gte(schema.agentRuns.createdAt, since)).orderBy(desc(schema.agentRuns.createdAt)).limit(30),
    db.select().from(schema.notebookEntries).where(gte(schema.notebookEntries.createdAt, since)).orderBy(desc(schema.notebookEntries.createdAt)).limit(50),
  ]);

  return NextResponse.json({
    runs: runs.map((r) => ({
      id: r.id,
      trigger: r.trigger,
      promptVersion: r.promptVersion,
      createdAt: r.createdAt.toISOString(),
      actionsExecuted: r.actionsExecuted,
      actionsRejected: r.actionsRejected,
    })),
    notebookEntries: notes,
  });
}
