import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { buildRoomSnapshot } from "@/lib/tertius/snapshot";

export async function GET(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const { snapshot } = await buildRoomSnapshot();
  return NextResponse.json(snapshot);
}
