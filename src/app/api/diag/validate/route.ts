import { NextResponse } from "next/server";
import { withDiagAuth } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { desc, inArray } from "drizzle-orm";
import { DecideOutputSchema } from "@/lib/agent/schemas";
import { buildRoomSnapshot } from "@/lib/agent/snapshot";
import { validateActionAgainstSnapshot } from "@/lib/agent/validate";
import type { ProfileField } from "@/lib/domain";

/**
 * Checks proposed actions against Zod schemas and the exact production
 * `validateActionAgainstSnapshot` gate (including verbatim rationale quotes
 * and intra-batch duplicate-proposal checks) without executing them.
 */
export const POST = withDiagAuth(async (req: Request) => {
  try {
    const parsed = DecideOutputSchema.parse(await req.json());
    const { snapshot, slotsByPerson } = await buildRoomSnapshot();

    // Load approved profiles for any proposed members so quote verification runs faithfully
    const memberIds = Array.from(
      new Set(
        parsed.actions.flatMap((a) => (a.type === "propose_match" ? a.members : []))
      )
    );
    const fullProfilesByPerson: Record<string, { bio?: string; fields: ProfileField[] }> = {};
    if (memberIds.length > 0) {
      const db = getDb();
      const profRows = await db
        .select()
        .from(schema.profiles)
        .where(inArray(schema.profiles.personId, memberIds))
        .orderBy(desc(schema.profiles.version));
      for (const pid of memberIds) {
        const prof = profRows.find((pr) => pr.personId === pid && pr.approvedAt !== null);
        if (prof) fullProfilesByPerson[pid] = { bio: prof.bio, fields: prof.fields };
      }
    }

    const alreadyProposedInRun = new Set<string>();
    const results = parsed.actions.map((action) => {
      const verdict = validateActionAgainstSnapshot(action, {
        snapshot,
        slotsByPerson,
        fullProfilesByPerson,
        alreadyProposedInRun,
      });
      if (verdict.valid && action.type === "propose_match") {
        action.members.forEach((m) => alreadyProposedInRun.add(m));
      }
      return { action, ...verdict };
    });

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
