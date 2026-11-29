import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { runTertiusMatching } from "@/lib/tertius/runner";
import type { RoomSnapshot } from "@/lib/tertius/snapshot";

/**
 * Re-runs a past snapshot as a dry run with the current prompt (or optional override model)
 * and shows the diff between original actions and replayed actions.
 */
export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const body = (await req.json().catch(() => ({}))) as { model?: string };
  const db = getDb();

  const rows = await db.select().from(schema.agentRuns).where(eq(schema.agentRuns.id, id)).limit(1);
  const pastRun = rows[0];
  if (!pastRun) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  const replayed = await runTertiusMatching({
    trigger: `replay:${id}`,
    dryRun: true,
    bypassDebounce: true,
    overrideModel: body.model,
    snapshotOverride: pastRun.input as RoomSnapshot,
  });

  return NextResponse.json({
    originalRunId: pastRun.id,
    originalPromptVersion: pastRun.promptVersion,
    replayedPromptVersion: replayed.promptVersion,
    originalActionsExecuted: pastRun.actionsExecuted,
    replayedActionsExecuted: replayed.actionsExecuted,
    replayedActionsRejected: replayed.actionsRejected,
    costUsd: replayed.costUsd,
  });
}
