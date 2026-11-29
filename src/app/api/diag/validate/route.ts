import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { DecideOutputSchema } from "@/lib/tertius/schemas";
import { validateMatchGroup, MemberEligibility } from "@/lib/domain";
import { buildRoomSnapshot } from "@/lib/tertius/snapshot";

/**
 * Checks proposed actions against Zod schemas and `domain.ts` without executing them.
 */
export async function POST(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  try {
    const parsed = DecideOutputSchema.parse(await req.json());
    const { snapshot, slotsByPerson } = await buildRoomSnapshot();
    const cardById = new Map(
      [...snapshot.peopleNeedingAction, ...snapshot.otherParticipants].map((c) => [c.id, c])
    );

    const results = parsed.actions.map((action) => {
      if (action.type !== "propose_match") {
        return { action, valid: true, reason: "ok" };
      }

      const members: MemberEligibility[] = [];
      for (const pid of action.members) {
        const card = cardById.get(pid);
        if (!card) {
          return { action, valid: false, reason: `Unknown or inactive member ${pid}` };
        }
        members.push({
          id: card.id,
          team: card.team,
          status: "active",
          optedIn: true,
          profileApproved: true,
          liveProposalCount: card.hasLiveProposal ? 1 : 0,
          chatsThisWeek: card.chatsThisWeek,
        });
      }

      const groupCheck = validateMatchGroup(members, snapshot.priorPairs);
      if (!groupCheck.valid) return { action, ...groupCheck };

      for (const slotUtc of action.slotsUtc) {
        for (const pid of action.members) {
          if (!(slotsByPerson[pid] ?? []).some((s) => s.startUtc === slotUtc)) {
            return { action, valid: false, reason: `Slot ${slotUtc} unavailable for ${pid}` };
          }
        }
      }

      return { action, valid: true, reason: "ok" };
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
}
