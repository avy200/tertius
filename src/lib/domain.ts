/**
 * domain.ts — Tertius Verified Core & Invariants
 *
 * Pure TypeScript (zero I/O, zero Date.now(), zero side effects).
 * Annotated with LemmaScript `//@` contracts for formal verification (`lsc check --backend=dafny`).
 *
 * Every mutation from API routes, workflows, and headless Tertius runs MUST pass
 * through this gate before writing to Postgres, Redis, or Telnyx.
 *
 * Verified Core Invariants (10 rules, LemmaScript -> Dafny):
 *  1. Proposed slot lies inside every member's windows and outside exceptions / padded busy blocks.
 *  2. At most 1 live proposal per person and at most 2 chats per calendar week.
 *  3. No overlapping bookings for any person (including 15-min walk buffer).
 *  4. Match has 2 or 3 distinct active opted-in members, no same-team pairs,
 *     no prior pair repeated as a pair, and at most 1 prior pair inside a trio.
 *  5. Match transitions follow proposed -> scheduling -> confirmed -> completed | failed;
 *     confirmation requires every member to have accepted the same slot.
 *  6. Intro inputs for other members contain ONLY `shareable` fields (never `matching_only`).
 *  7. Notification counts stay within the per-person rate limit.
 *  8. Friday empty-window availability nudge eligibility.
 *  9. Protocol mutual exclusion (respond vs expire, cancel vs feedback), meeting phase, and 2->3 rescue guard.
 * 10. Interview session lifecycle & transcript retention contract.
 */

export const MAX_WEEKLY_CHATS = 2;
export const MAX_LIVE_PROPOSALS = 1;
export const CHAT_DURATION_MINUTES = 45;
export const GRID_STEP_MINUTES = 15;
export const WALK_BUFFER_MINUTES = 15;
export const LOOKAHEAD_WEEKS = 4;
export const MAX_SLOTS_PER_PROPOSAL = 3;
export const MAX_OTHER_TIME_RETRIES = 2;

export type PersonStatus = "active" | "paused" | "opted_out";
export type FieldVisibility = "shareable" | "matching_only";
export type MatchStatus = "proposed" | "scheduling" | "confirmed" | "completed" | "failed";

export interface TimeInterval {
  startMs: number;
  endMs: number;
}

export interface ProfileField {
  key: string;
  value: string;
  visibility: FieldVisibility;
}

export interface MemberEligibility {
  id: string;
  team: string;
  status: PersonStatus;
  optedIn: boolean;
  profileApproved: boolean;
  liveProposalCount: number;
  chatsThisWeek: number;
}

export interface PriorPair {
  memberA: string;
  memberB: string;
}

// ---------------------------------------------------------------------------
// Invariant 1: Slot lies inside free windows and outside away exceptions
// ---------------------------------------------------------------------------

//@ contract Returns true iff [slotStart, slotEnd) is a valid non-empty interval contained in at least one window and overlapping zero away exceptions.
//@ requires slotStart < slotEnd
//@ ensures \result ==> exists(k, 0 <= k && k < windows.length && windows[k].startMs <= slotStart && slotEnd <= windows[k].endMs)
//@ ensures \result ==> forall(m, 0 <= m && m < awayExceptions.length ==> !(slotStart < awayExceptions[m].endMs && awayExceptions[m].startMs < slotEnd))
export function isSlotWithinWindows(
  slotStart: number,
  slotEnd: number,
  windows: TimeInterval[],
  awayExceptions: TimeInterval[]
): boolean {
  if (slotStart >= slotEnd) {
    return false;
  }

  let insideWindow = false;
  for (let i = 0; i < windows.length; i++) {
    //@ invariant 0 <= i && i <= windows.length
    //@ invariant insideWindow ==> exists(k, 0 <= k && k < i && windows[k].startMs <= slotStart && slotEnd <= windows[k].endMs)
    //@ decreases windows.length - i
    const w = windows[i];
    if (w.startMs <= slotStart && slotEnd <= w.endMs) {
      insideWindow = true;
      break;
    }
  }
  if (!insideWindow) {
    return false;
  }

  for (let j = 0; j < awayExceptions.length; j++) {
    //@ invariant 0 <= j && j <= awayExceptions.length
    //@ invariant forall(m, 0 <= m && m < j ==> !(slotStart < awayExceptions[m].endMs && awayExceptions[m].startMs < slotEnd))
    //@ decreases awayExceptions.length - j
    const ex = awayExceptions[j];
    if (slotStart < ex.endMs && ex.startMs < slotEnd) {
      return false;
    }
  }

  return true;
}

//@ contract Widens each busy interval by bufferMs before and after (e.g., 15-min walk buffer to/from a cafe).
//@ requires bufferMs >= 0
//@ ensures \result.length === intervals.length
export function padBusyIntervals(
  intervals: TimeInterval[],
  bufferMs: number
): TimeInterval[] {
  const padded: TimeInterval[] = [];
  for (let i = 0; i < intervals.length; i++) {
    //@ invariant 0 <= i && i <= intervals.length
    //@ invariant padded.length === i
    //@ decreases intervals.length - i
    const iv = intervals[i];
    padded.push({
      startMs: iv.startMs - bufferMs,
      endMs: iv.endMs + bufferMs,
    });
  }
  return padded;
}

// ---------------------------------------------------------------------------
// Invariant 2: At most 1 live proposal and at most 2 chats per calendar week
// ---------------------------------------------------------------------------

//@ contract A person can enter a new proposal iff they have 0 live proposals and fewer than 2 chats this week.
//@ requires liveProposalCount >= 0
//@ requires chatsThisWeek >= 0
//@ ensures \result === (liveProposalCount < 1 && chatsThisWeek < 2)
export function canParticipateInNewProposal(
  liveProposalCount: number,
  chatsThisWeek: number
): boolean {
  return liveProposalCount < MAX_LIVE_PROPOSALS && chatsThisWeek < MAX_WEEKLY_CHATS;
}

// ---------------------------------------------------------------------------
// Invariant 3: No overlapping bookings for a person
// ---------------------------------------------------------------------------

//@ contract Returns true iff [slotStart, slotEnd) does not overlap any existing booking.
//@ requires slotStart < slotEnd
//@ ensures \result ==> forall(k, 0 <= k && k < existingBookings.length ==> !(slotStart < existingBookings[k].endMs && existingBookings[k].startMs < slotEnd))
export function hasNoOverlappingBooking(
  slotStart: number,
  slotEnd: number,
  existingBookings: TimeInterval[]
): boolean {
  if (slotStart >= slotEnd) {
    return false;
  }
  for (let i = 0; i < existingBookings.length; i++) {
    //@ invariant 0 <= i && i <= existingBookings.length
    //@ invariant forall(k, 0 <= k && k < i ==> !(slotStart < existingBookings[k].endMs && existingBookings[k].startMs < slotEnd))
    //@ decreases existingBookings.length - i
    const b = existingBookings[i];
    if (slotStart < b.endMs && b.startMs < slotEnd) {
      return false;
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Invariant 4: Group composition (2 or 3 distinct, active, opted-in, approved,
//              no same team, no repeated pair as pair, <= 1 prior pair in trio)
// ---------------------------------------------------------------------------

export function isPriorPair(a: string, b: string, priorPairs: PriorPair[]): boolean {
  for (let i = 0; i < priorPairs.length; i++) {
    //@ invariant 0 <= i && i <= priorPairs.length
    //@ decreases priorPairs.length - i
    const p = priorPairs[i];
    if ((p.memberA === a && p.memberB === b) || (p.memberA === b && p.memberB === a)) {
      return true;
    }
  }
  return false;
}

export interface GroupValidationResult {
  valid: boolean;
  reason: string;
}

//@ contract Validates that a match group has 2 or 3 distinct active opted-in approved members within caps, none on the same team, no repeated pair as a pair, and at most 1 prior pair inside a trio.
//@ requires forall(k, 0 <= k && k < members.length ==> members[k].liveProposalCount >= 0 && members[k].chatsThisWeek >= 0)
//@ ensures \result.valid ==> (members.length === 2 || members.length === 3)
//@ ensures \result.valid ==> forall(k, 0 <= k && k < members.length ==> members[k].status === "active" && members[k].optedIn && members[k].profileApproved && members[k].liveProposalCount < 1 && members[k].chatsThisWeek < 2)
//@ ensures \result.valid ==> forall(a, forall(b, 0 <= a && a < b && b < members.length ==> members[a].id !== members[b].id && members[a].team !== members[b].team))
export function validateMatchGroup(
  members: MemberEligibility[],
  priorPairs: PriorPair[]
): GroupValidationResult {
  if (members.length !== 2 && members.length !== 3) {
    return { valid: false, reason: "Match must have exactly 2 or 3 members" };
  }

  for (let i = 0; i < members.length; i++) {
    //@ invariant 0 <= i && i <= members.length
    //@ invariant forall(k, 0 <= k && k < i ==> members[k].status === "active" && members[k].optedIn && members[k].profileApproved && members[k].liveProposalCount < 1 && members[k].chatsThisWeek < 2)
    //@ decreases members.length - i
    const m = members[i];
    if (m.status !== "active" || !m.optedIn) {
      return { valid: false, reason: `Member ${m.id} is not active and opted in` };
    }
    if (!m.profileApproved) {
      return { valid: false, reason: `Member ${m.id} does not have an approved profile` };
    }
    if (!canParticipateInNewProposal(m.liveProposalCount, m.chatsThisWeek)) {
      return {
        valid: false,
        reason: `Member ${m.id} has a live proposal or reached the weekly cap (${MAX_WEEKLY_CHATS})`,
      };
    }
  }

  let priorPairCount = 0;
  for (let i = 0; i < members.length; i++) {
    //@ invariant 0 <= i && i <= members.length
    //@ invariant forall(a, forall(b, 0 <= a && a < i && a < b && b < members.length ==> members[a].id !== members[b].id && members[a].team !== members[b].team))
    //@ decreases members.length - i
    for (let j = i + 1; j < members.length; j++) {
      //@ invariant i + 1 <= j && j <= members.length
      //@ invariant forall(a, forall(b, 0 <= a && a < i && a < b && b < members.length ==> members[a].id !== members[b].id && members[a].team !== members[b].team))
      //@ invariant forall(b, i + 1 <= b && b < j ==> members[i].id !== members[b].id && members[i].team !== members[b].team)
      //@ decreases members.length - j
      if (members[i].id === members[j].id) {
        return { valid: false, reason: `Duplicate member ${members[i].id}` };
      }
      if (members[i].team === members[j].team) {
        return {
          valid: false,
          reason: `Members ${members[i].id} and ${members[j].id} share team ${members[i].team}`,
        };
      }
      if (isPriorPair(members[i].id, members[j].id, priorPairs)) {
        priorPairCount = priorPairCount + 1;
      }
    }
  }

  if (members.length === 2 && priorPairCount > 0) {
    return { valid: false, reason: "Prior pair cannot be matched again as a pair" };
  }
  if (members.length === 3 && priorPairCount > 1) {
    return { valid: false, reason: "A trio may contain at most one prior pair" };
  }

  return { valid: true, reason: "ok" };
}

// ---------------------------------------------------------------------------
// Invariant 5: Match state machine + unanimous confirmation
// ---------------------------------------------------------------------------

//@ contract Enforces allowed match state transitions and requires unanimous acceptance for confirmation.
//@ requires acceptedForSlotCount >= 0
//@ ensures (memberCount < 2 || memberCount > 3) ==> \result === false
//@ ensures (from === "completed" || from === "failed") ==> \result === false
//@ ensures (memberCount >= 2 && memberCount <= 3 && from === "scheduling" && to === "confirmed") ==> \result === (acceptedForSlotCount === memberCount)
export function isValidMatchTransition(
  from: MatchStatus,
  to: MatchStatus,
  memberCount: number,
  acceptedForSlotCount: number
): boolean {
  if (memberCount < 2 || memberCount > 3) {
    return false;
  }
  if (from === "proposed") {
    return to === "scheduling" || to === "failed";
  }
  if (from === "scheduling") {
    if (to === "confirmed") {
      return acceptedForSlotCount === memberCount;
    }
    return to === "failed";
  }
  if (from === "confirmed") {
    return to === "completed" || to === "failed" || to === "scheduling";
  }
  // completed and failed are terminal states
  return false;
}

// ---------------------------------------------------------------------------
// Invariant 6: Intro visibility isolation (shareable-only for other members)
// ---------------------------------------------------------------------------

//@ contract Filters another member's profile fields so ONLY `shareable` fields can enter intro generation.
//@ ensures forall(k, 0 <= k && k < \result.length ==> \result[k].visibility === "shareable")
export function filterShareableFields(fields: ProfileField[]): ProfileField[] {
  const result: ProfileField[] = [];
  for (let i = 0; i < fields.length; i++) {
    //@ invariant 0 <= i && i <= fields.length
    //@ invariant forall(k, 0 <= k && k < result.length ==> result[k].visibility === "shareable")
    //@ decreases fields.length - i
    if (fields[i].visibility === "shareable") {
      result.push(fields[i]);
    }
  }
  return result;
}

export interface IntroMemberInput {
  id: string;
  name: string;
  role: string;
  team: string;
  bio: string;
  fields: ProfileField[];
}

export interface AssembledIntroContext {
  recipient: IntroMemberInput;
  others: IntroMemberInput[];
}

/**
 * Code-enforced visibility boundary: recipient receives their own full profile;
 * every other member's fields are stripped to `shareable` only before any model call.
 */
//@ contract Recipient gets their full profile; every other member's fields are proven shareable-only.
//@ requires exists(k, 0 <= k && k < allMembers.length && allMembers[k].id === recipientId)
//@ ensures \result.recipient.id === recipientId
//@ ensures forall(o, 0 <= o && o < \result.others.length ==> forall(f, 0 <= f && f < \result.others[o].fields.length ==> \result.others[o].fields[f].visibility === "shareable"))
export function assembleIntroInputs(
  recipientId: string,
  allMembers: IntroMemberInput[]
): AssembledIntroContext {
  let recipientIdx = -1;
  const others: IntroMemberInput[] = [];

  for (let i = 0; i < allMembers.length; i++) {
    //@ invariant 0 <= i && i <= allMembers.length
    //@ invariant recipientIdx === -1 || (0 <= recipientIdx && recipientIdx < i && allMembers[recipientIdx].id === recipientId)
    //@ invariant exists(k, 0 <= k && k < i && allMembers[k].id === recipientId) ==> (0 <= recipientIdx && recipientIdx < i)
    //@ invariant forall(o, 0 <= o && o < others.length ==> forall(f, 0 <= f && f < others[o].fields.length ==> others[o].fields[f].visibility === "shareable"))
    //@ decreases allMembers.length - i
    const m = allMembers[i];
    if (m.id === recipientId) {
      recipientIdx = i;
    } else {
      others.push({
        id: m.id,
        name: m.name,
        role: m.role,
        team: m.team,
        bio: m.bio,
        fields: filterShareableFields(m.fields),
      });
    }
  }

  if (recipientIdx < 0) {
    throw new Error("Recipient is not a member of this match");
  }

  return { recipient: allMembers[recipientIdx], others };
}

// ---------------------------------------------------------------------------
// Invariant 7: Per-person notification rate limit
// ---------------------------------------------------------------------------

//@ contract Returns true iff sending one more notification stays within the per-person window cap.
//@ requires sentInWindow >= 0
//@ requires maxPerWindow >= 0
//@ ensures \result === (sentInWindow < maxPerWindow)
export function isWithinNotificationLimit(
  sentInWindow: number,
  maxPerWindow: number
): boolean {
  return sentInWindow < maxPerWindow;
}

// ---------------------------------------------------------------------------
// Composite validation gate for Tertius propose_match actions
// ---------------------------------------------------------------------------

export interface RationaleQuoteCheck {
  personId: string;
  fieldKey: string;
  quote: string;
}

/**
 * Hallucination control: every rationale quote must appear verbatim inside
 * the cited member's approved profile fields, be non-trivial (>= 4 non-space chars),
 * and belong to a member of the proposed match when `allowedMemberIds` is supplied.
 */
export function verifyRationaleQuotes(
  quotes: RationaleQuoteCheck[],
  approvedFieldsByPerson: Record<string, ProfileField[]>,
  allowedMemberIds?: string[]
): GroupValidationResult {
  if (quotes.length === 0) {
    return { valid: false, reason: "Rationale must quote at least one approved profile field" };
  }
  for (let i = 0; i < quotes.length; i++) {
    const q = quotes[i];
    const trimmed = q.quote.trim();
    if (trimmed.length < 4) {
      return { valid: false, reason: "Rationale quote must be at least 4 non-whitespace characters" };
    }
    if (allowedMemberIds && !allowedMemberIds.includes(q.personId)) {
      return {
        valid: false,
        reason: `Quoted person ${q.personId} is not a member of this match`,
      };
    }
    const fields = approvedFieldsByPerson[q.personId];
    if (!fields) {
      return { valid: false, reason: `Quoted person ${q.personId} not found in approved profiles` };
    }
    let foundField: ProfileField | null = null;
    for (let j = 0; j < fields.length; j++) {
      if (fields[j].key === q.fieldKey) {
        foundField = fields[j];
        break;
      }
    }
    if (!foundField) {
      return { valid: false, reason: `Field ${q.fieldKey} not found on ${q.personId}` };
    }
    if (!foundField.value.toLowerCase().includes(trimmed.toLowerCase())) {
      return {
        valid: false,
        reason: `Quote "${q.quote}" not found in ${q.personId}.${q.fieldKey}`,
      };
    }
  }
  return { valid: true, reason: "ok" };
}

// ---------------------------------------------------------------------------
// Invariant 8: Friday Availability Refresh Nudge Eligibility
// ---------------------------------------------------------------------------

//@ contract A member is nudged on Friday iff they are active, opted-in, profile-approved, have no connected calendar, and have zero open manual windows.
//@ requires manualRuleCount >= 0
//@ ensures !isFriday ==> \result === false
//@ ensures status !== "active" ==> \result === false
//@ ensures !optedIn ==> \result === false
//@ ensures !hasApprovedProfile ==> \result === false
//@ ensures hasConnectedCalendar ==> \result === false
//@ ensures manualRuleCount > 0 ==> \result === false
export function shouldSendAvailabilityNudge(
  isFriday: boolean,
  status: PersonStatus,
  optedIn: boolean,
  hasApprovedProfile: boolean,
  hasConnectedCalendar: boolean,
  manualRuleCount: number
): boolean {
  return (
    isFriday &&
    status === "active" &&
    optedIn &&
    hasApprovedProfile &&
    !hasConnectedCalendar &&
    manualRuleCount === 0
  );
}

// ---------------------------------------------------------------------------
// Invariant 9: Protocol Transition Safety (Expiry Mutual Exclusion, Future-Only
//              Cancel, and Bounded 2 -> 3 Rescue Trio Guard)
// ---------------------------------------------------------------------------

export type ProposalStatus = "active" | "confirmed" | "passed" | "expired" | "rescheduling";

//@ contract A participant may respond to a proposal iff it is active and strictly before expiresAtMs.
//@ ensures proposalStatus !== "active" ==> \result === false
//@ ensures nowMs >= expiresAtMs ==> \result === false
export function canRespondToProposal(
  proposalStatus: ProposalStatus,
  nowMs: number,
  expiresAtMs: number
): boolean {
  return proposalStatus === "active" && nowMs < expiresAtMs;
}

//@ contract A timer sweep may expire a proposal iff it is active and at or past expiresAtMs (mutually exclusive with canRespondToProposal).
//@ ensures proposalStatus !== "active" ==> \result === false
//@ ensures nowMs < expiresAtMs ==> \result === false
export function canExpireProposal(
  proposalStatus: ProposalStatus,
  nowMs: number,
  expiresAtMs: number
): boolean {
  return proposalStatus === "active" && nowMs >= expiresAtMs;
}

//@ contract A confirmed match may be cancelled iff it is confirmed and strictly before its scheduled slotUtcMs.
//@ ensures matchStatus !== "confirmed" ==> \result === false
//@ ensures nowMs >= slotUtcMs ==> \result === false
export function canCancelConfirmedMatch(
  matchStatus: MatchStatus,
  nowMs: number,
  slotUtcMs: number
): boolean {
  return matchStatus === "confirmed" && nowMs < slotUtcMs;
}

//@ contract Folding a stood-up member into an existing confirmed pair is valid iff the match is confirmed, currently size 2 (yielding a 3-person trio), at the exact same slot, and the rescue member is active, opted-in, and not already in the match.
//@ requires existingMemberCount >= 0
//@ ensures matchStatus !== "confirmed" ==> \result === false
//@ ensures existingMemberCount !== 2 ==> \result === false
//@ ensures matchSlotUtcMs !== rescueSlotUtcMs ==> \result === false
//@ ensures rescuePersonStatus !== "active" ==> \result === false
//@ ensures !rescueOptedIn ==> \result === false
//@ ensures alreadyMember ==> \result === false
export function canRescueIntoConfirmedPair(
  matchStatus: MatchStatus,
  existingMemberCount: number,
  matchSlotUtcMs: number,
  rescueSlotUtcMs: number,
  rescuePersonStatus: PersonStatus,
  rescueOptedIn: boolean,
  alreadyMember: boolean
): boolean {
  return (
    matchStatus === "confirmed" &&
    existingMemberCount === 2 &&
    matchSlotUtcMs === rescueSlotUtcMs &&
    rescuePersonStatus === "active" &&
    rescueOptedIn &&
    !alreadyMember
  );
}

//@ contract Calendar invite sequence numbers strictly increase on match mutations (e.g. trio rescue).
//@ requires currentSequence >= 1
//@ ensures \result > currentSequence
//@ ensures \result === currentSequence + 1
export function nextIcsSequence(currentSequence: number): number {
  return currentSequence + 1;
}

export type MeetingPhase = "upcoming" | "completed" | "closed";

//@ contract Feedback is allowed iff the match is confirmed or completed and at or past its scheduled slotUtcMs (strictly mutually exclusive with canCancelConfirmedMatch).
//@ ensures (matchStatus !== "confirmed" && matchStatus !== "completed") ==> \result === false
//@ ensures nowMs < slotUtcMs ==> \result === false
export function canSubmitFeedback(
  matchStatus: MatchStatus,
  nowMs: number,
  slotUtcMs: number
): boolean {
  return (matchStatus === "confirmed" || matchStatus === "completed") && nowMs >= slotUtcMs;
}

//@ contract Derives the authoritative UI/API phase of a meeting on the books: "upcoming" (cancel only) before slotUtcMs, "completed" (feedback only) at or after slotUtcMs, else "closed".
//@ ensures (matchStatus === "confirmed" && nowMs < slotUtcMs) ==> \result === "upcoming"
//@ ensures ((matchStatus === "confirmed" || matchStatus === "completed") && nowMs >= slotUtcMs) ==> \result === "completed"
//@ ensures (matchStatus === "failed" || matchStatus === "proposed" || matchStatus === "scheduling") ==> \result === "closed"
export function getMeetingPhase(
  matchStatus: MatchStatus,
  nowMs: number,
  slotUtcMs: number
): MeetingPhase {
  if (matchStatus === "confirmed" && nowMs < slotUtcMs) {
    return "upcoming";
  }
  if ((matchStatus === "confirmed" || matchStatus === "completed") && nowMs >= slotUtcMs) {
    return "completed";
  }
  return "closed";
}

// ---------------------------------------------------------------------------
// Invariant 10: Interview Session Lifecycle & Transcript Retention Contract
// ---------------------------------------------------------------------------

export type InterviewState = "chatting" | "ready_to_draft" | "drafted_unapproved" | "approved";

//@ contract Derives the authoritative interview lifecycle state: approved takes precedence over unapproved draft, which takes precedence over ready_to_draft (requires turns), else chatting.
//@ ensures hasApprovedProfile ==> \result === "approved"
//@ ensures (!hasApprovedProfile && hasDraftProfile) ==> \result === "drafted_unapproved"
//@ ensures (!hasApprovedProfile && !hasDraftProfile && readyToDraft && hasTurns) ==> \result === "ready_to_draft"
//@ ensures (!hasApprovedProfile && !hasDraftProfile && (!readyToDraft || !hasTurns)) ==> \result === "chatting"
export function getInterviewState(
  hasTurns: boolean,
  readyToDraft: boolean,
  hasDraftProfile: boolean,
  hasApprovedProfile: boolean
): InterviewState {
  if (hasApprovedProfile) {
    return "approved";
  }
  if (hasDraftProfile) {
    return "drafted_unapproved";
  }
  if (readyToDraft && hasTurns) {
    return "ready_to_draft";
  }
  return "chatting";
}

/**
 * Raw interview turns are preserved while reviewing an unapproved draft (`approve = false`)
 * so the user can return to chat, and cleared immediately once the bio is approved (`approve = true`).
 */
export function shouldClearInterviewTurnsOnProfileSave(approve: boolean): boolean {
  return approve;
}

//@ contract A participant may trigger bio drafting from chat iff they have contributed at least one user turn.
//@ requires userTurnCount >= 0
//@ ensures \result === (userTurnCount >= 1)
export function canDraftBioFromInterview(userTurnCount: number): boolean {
  return userTurnCount >= 1;
}
