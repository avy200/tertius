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

  // Stream SSE keepalives every 5s so mobile Safari never aborts silent 60s+ matching runs
  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      const send = (payload: Record<string, unknown>) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
      };
      // Flush first byte immediately so mobile Safari never drops the connection
      controller.enqueue(encoder.encode(`: started\n\n`));
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: keepalive\n\n`));
        } catch {
          // stream already closed
        }
      }, 5000);

      try {
        const result = await runTertiusMatching({
          trigger: "demo_home_button",
          bypassDebounce: true,
        });
        send({
          ok: true,
          done: true,
          runId: result.runId,
          executedCount: result.actionsExecuted.length,
          rejectedCount: result.actionsRejected.length,
        });
      } catch (err) {
        console.error("[tertius:demo/run-match]", err);
        send({
          ok: false,
          error: err instanceof Error ? err.message : "Matching run failed",
        });
      } finally {
        clearInterval(heartbeat);
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
});
