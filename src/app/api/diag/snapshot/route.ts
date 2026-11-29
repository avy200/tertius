import { NextResponse } from "next/server";
import { withDiagAuth } from "@/lib/auth";
import { buildRoomSnapshot } from "@/lib/agent/snapshot";

export const GET = withDiagAuth(async () => {
  const { snapshot } = await buildRoomSnapshot();
  return NextResponse.json(snapshot);
});
