import { NextResponse } from "next/server";
import { withDiagAuth } from "@/lib/auth";
import { DecideOutputSchema } from "@/lib/tertius/schemas";
import { buildRoomSnapshot } from "@/lib/tertius/snapshot";
import { validateActionAgainstSnapshot } from "@/lib/tertius/validate";

/**
 * Checks proposed actions against Zod schemas and `domain.ts` without executing them.
 */
export const POST = withDiagAuth(async (req: Request) => {
  try {
    const parsed = DecideOutputSchema.parse(await req.json());
    const { snapshot, slotsByPerson } = await buildRoomSnapshot();
    const results = parsed.actions.map((action) => ({
      action,
      ...validateActionAgainstSnapshot(action, { snapshot, slotsByPerson }),
    }));

    return NextResponse.json({
      allValid: results.every((r) => r.valid),
      results,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Validation failed" },
      { status: 400 }
    );
  }
});
