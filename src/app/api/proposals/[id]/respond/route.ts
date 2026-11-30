import { NextResponse } from "next/server";
import { withUserAuth } from "@/lib/auth";
import { respondToProposal } from "@/lib/agent/proposals";
import { z } from "zod";

const BodySchema = z.object({
  action: z.enum(["accept", "other_time", "pass"]),
});

export const POST = withUserAuth(
  async (req: Request, personId: string, context: { params: Promise<{ id: string }> }) => {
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
);
