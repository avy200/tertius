import { after, NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import {
  createPendingAgentRun,
  getAgentRunStatus,
  runTertiusMatching,
} from "@/lib/agent/runner";

export const maxDuration = 300;

const DEMO_ALLOWED_PHONE = "+16464152245";

async function isDemoAllowed(personId: string): Promise<boolean> {
  const db = getDb();
  const [person] = await db
    .select({ phone: schema.persons.phone })
    .from(schema.persons)
    .where(eq(schema.persons.id, personId))
    .limit(1);
  return Boolean(person && person.phone === DEMO_ALLOWED_PHONE);
}

/**
 * GET /api/demo/run-match?runId=...
 * Returns durable job status from `agent_runs` (or the latest in-flight run if `runId` is omitted).
 */
export const GET = withUserAuth(async (req: Request, personId: string) => {
  if (!(await isDemoAllowed(personId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(req.url);
  const runId = url.searchParams.get("runId") ?? undefined;
  const run = await getAgentRunStatus(runId);

  return NextResponse.json({ ok: true, run });
});

/**
 * POST /api/demo/run-match
 * Enqueues a durable matching run (`agent_runs.status = "running"`) and returns 202 Accepted
 * immediately (~50ms). Execution continues post-response via Next.js 15 `after()`.
 * Idempotent: if a run is already in flight (< 5 min), returns its existing `runId`.
 */
export const POST = withUserAuth(async (_req: Request, personId: string) => {
  if (!(await isDemoAllowed(personId))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { runId, stage, resumed } = await createPendingAgentRun("demo_home_button");

  if (!resumed) {
    after(async () => {
      try {
        await runTertiusMatching({
          runId,
          trigger: "demo_home_button",
          bypassDebounce: true,
        });
      } catch (err) {
        console.error("[tertius:demo/run-match]", err);
      }
    });
  }

  return NextResponse.json(
    {
      ok: true,
      runId,
      status: "running",
      stage,
      resumed,
    },
    { status: 202 }
  );
});
