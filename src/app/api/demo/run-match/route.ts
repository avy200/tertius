import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { runTertiusMatching } from "@/lib/agent/runner";

export const maxDuration = 300;

const DEMO_ALLOWED_PHONE = "+16464152245";

export const POST = withUserAuth(async (_req: Request, personId: string) => {
  const db = getDb();
  const [person] = await db
    .select({ phone: schema.persons.phone })
    .from(schema.persons)
    .where(eq(schema.persons.id, personId))
    .limit(1);

  if (!person || person.phone !== DEMO_ALLOWED_PHONE) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const result = await runTertiusMatching({
      trigger: "demo_home_button",
      bypassDebounce: true,
    });
    return NextResponse.json({
      ok: true,
      runId: result.runId,
      executedCount: result.actionsExecuted.length,
      rejectedCount: result.actionsRejected.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Matching run failed" },
      { status: 500 }
    );
  }
});
