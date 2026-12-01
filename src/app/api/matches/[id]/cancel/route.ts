import { NextResponse } from "next/server";
import { withUserAuth } from "@/lib/auth";
import { cancelConfirmedMatch } from "@/lib/agent/proposals";
import { rescueCancelledSlot } from "@/lib/agent/runner";

export const maxDuration = 120;

export const POST = withUserAuth(
  async (_req: Request, personId: string, context: { params: Promise<{ id: string }> }) => {
    try {
      const { id } = await context.params;
      const cancelled = await cancelConfirmedMatch(id, personId);

      // Post-commit: immediately notify stood-up member(s) and search for a same-slot replacement.
      // Isolated so a post-commit rescue error still returns 200 for the committed cancellation.
      let rescue: Awaited<ReturnType<typeof rescueCancelledSlot>> = [];
      let rescueError: string | undefined;
      try {
        rescue = await rescueCancelledSlot({
          stoodUpPersonIds: cancelled.stoodUpMemberIds,
          slotUtc: cancelled.slotUtc,
          excludePersonIds: [personId],
        });
      } catch (err) {
        rescueError = err instanceof Error ? err.message : "Rescue failed";
        console.error(`[cancel] Post-commit rescue failed for ${cancelled.matchId}:`, err);
      }

      return NextResponse.json({
        ok: true,
        matchId: cancelled.matchId,
        rescue,
        ...(rescueError ? { rescueError } : {}),
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Could not cancel chat" },
        { status: 400 }
      );
    }
  }
);
