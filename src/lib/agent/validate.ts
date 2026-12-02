/**
 * validate.ts — Canonical Action Validator (Single Gate for runner.ts & /api/diag/validate)
 *
 * Eliminates duplicate validation logic between headless Tertius runs and
 * diagnostic dry-run validation. All business invariants delegate to `domain.ts`.
 */

import {
  validateMatchGroup,
  verifyRationaleQuotes,
  MemberEligibility,
  ProfileField,
} from "@/lib/domain";
import { getNyIsoWeekKey } from "@/lib/time";
import type { TertiusAction } from "./schemas";
import type { RoomSnapshot } from "./snapshot";

export interface ActionValidationContext {
  snapshot: RoomSnapshot;
  slotsByPerson: Record<string, Array<{ startUtc: string }>>;
  fullProfilesByPerson?: Record<string, { bio?: string; fields: ProfileField[] }>;
  alreadyProposedInRun?: Set<string>;
}

export function validateActionAgainstSnapshot(
  action: TertiusAction,
  ctx: ActionValidationContext
): { valid: boolean; reason: string } {
  const cardById = new Map(
    [...ctx.snapshot.peopleNeedingAction, ...ctx.snapshot.otherParticipants].map((c) => [c.id, c])
  );

  // Compliance gate: model-authored SMS may only target active, opted-in, approved members
  if (action.type === "send_message") {
    if (!cardById.has(action.personId)) {
      return {
        valid: false,
        reason: `Cannot send_message to paused, opted-out, or unknown member ${action.personId}`,
      };
    }
    return { valid: true, reason: "ok" };
  }

  if (action.type !== "propose_match") {
    return { valid: true, reason: "ok" };
  }

  // 1. Group eligibility (Invariants 2 & 4)
  // For multi-week lookahead, evaluate the weekly cap against the target week(s)
  // of the proposed slots (falling back to chatsThisWeek when chatsByWeek is absent).
  const targetWeekKeys = action.slotsUtc
    .map((iso) => Date.parse(iso))
    .filter((ms) => Number.isFinite(ms))
    .map((ms) => getNyIsoWeekKey(ms));

  const eligibilities: MemberEligibility[] = [];
  for (const pid of action.members) {
    const card = cardById.get(pid);
    if (!card) {
      return { valid: false, reason: `Member ${pid} not found in active approved snapshot` };
    }
    const maxChatsInTargetWeeks =
      card.chatsByWeek && targetWeekKeys.length > 0
        ? Math.max(...targetWeekKeys.map((wk) => card.chatsByWeek[wk] ?? 0))
        : card.chatsThisWeek;
    const liveProposalCount =
      card.hasLiveProposal || ctx.alreadyProposedInRun?.has(pid) ? 1 : 0;

    eligibilities.push({
      id: card.id,
      team: card.team,
      status: "active",
      optedIn: true,
      profileApproved: true,
      liveProposalCount,
      chatsThisWeek: maxChatsInTargetWeeks,
    });
  }

  const groupCheck = validateMatchGroup(eligibilities, ctx.snapshot.priorPairs);
  if (!groupCheck.valid) return groupCheck;

  // 2. Every proposed slot must be in the code-computed intersection (Invariant 1)
  for (const slotUtc of action.slotsUtc) {
    for (const pid of action.members) {
      const personSlots = ctx.slotsByPerson[pid] ?? [];
      if (!personSlots.some((s) => s.startUtc === slotUtc)) {
        return {
          valid: false,
          reason: `Slot ${slotUtc} is not in code-computed free slots for ${pid}`,
        };
      }
    }
  }

  // 3. Verbatim rationale quote check when full profiles are supplied
  if (ctx.fullProfilesByPerson) {
    const fieldsMap: Record<string, ProfileField[]> = {};
    for (const [pid, prof] of Object.entries(ctx.fullProfilesByPerson)) {
      const fields = [...prof.fields];
      if (prof.bio && !fields.some((f) => f.key === "bio")) {
        fields.push({ key: "bio", value: prof.bio, visibility: "shareable" });
      }
      fieldsMap[pid] = fields;
    }
    return verifyRationaleQuotes(action.rationaleQuotes, fieldsMap, action.members);
  }

  return { valid: true, reason: "ok" };
}
