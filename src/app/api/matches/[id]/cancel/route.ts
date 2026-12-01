import { NextResponse } from "next/server";
import { withUserAuth } from "@/lib/auth";
import { cancelConfirmedMatch } from "@/lib/agent/proposals";
import { rescueCancelledSlot } from "@/lib/agent/runner";

export const POST = withUserAuth(
  async (_req: Request, personId: string, context: { params: Promise<{ id: string }> }) => {
    try {
      const { id } = await context.params;
      const cancelled = await cancelConfirmedMatch(id, personId);

      // Post-commit: immediately notify stood-up member(s) and search for a same-slot replacement
      const rescue = await rescueCancelledSlot({
        stoodUpPersonIds: cancelled.stoodUpMemberIds,
        slotUtc: cancelled.slotUtc,
        excludePersonIds: [personId],
      });

      return NextResponse.json({
        ok: true,
        matchId: cancelled.matchId,
        rescue,
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Could not cancel chat" },
        { status: 400 }
      );
    }
  }
);
