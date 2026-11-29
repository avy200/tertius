import { NextResponse } from "next/server";
import { getSessionPersonId } from "@/lib/auth";
import { respondToProposal } from "@/lib/tertius/proposals";
import { z } from "zod";

const BodySchema = z.object({
  action: z.enum(["accept", "other_time", "pass"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const { id } = await context.params;
    const { action } = BodySchema.parse(await req.json());
    const result = await respondToProposal({ proposalId: id, personId, action });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to respond" },
      { status: 400 }
    );
  }
}
