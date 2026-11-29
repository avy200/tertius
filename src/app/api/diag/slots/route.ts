import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { buildRoomSnapshot } from "@/lib/tertius/snapshot";
import { checkSlots } from "@/lib/time";
import { z } from "zod";

const BodySchema = z.object({
  members: z.array(z.string().min(1)).min(2).max(3),
});

export async function POST(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const { members } = BodySchema.parse(await req.json());
    const { slotsByPerson } = await buildRoomSnapshot();
    const subset: typeof slotsByPerson = {};
    for (const id of members) {
      subset[id] = slotsByPerson[id] ?? [];
    }
    const result = checkSlots(subset);
    return NextResponse.json({
      members,
      ...result,
      sharedSlotCount: result.sharedSlots.length,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid members" },
      { status: 400 }
    );
  }
}
