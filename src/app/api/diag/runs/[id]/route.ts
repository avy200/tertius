import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { id } = await context.params;
  const db = getDb();
  const rows = await db.select().from(schema.agentRuns).where(eq(schema.agentRuns.id, id)).limit(1);
  if (!rows[0]) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  return NextResponse.json(rows[0]);
}
