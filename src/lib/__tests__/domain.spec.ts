import { describe, it, expect } from "vitest";
import {
  isSlotWithinWindows,
  padBusyIntervals,
  canParticipateInNewProposal,
  hasNoOverlappingBooking,
  validateMatchGroup,
  isValidMatchTransition,
  filterShareableFields,
  assembleIntroInputs,
  isWithinNotificationLimit,
  verifyRationaleQuotes,
  shouldSendAvailabilityNudge,
  canRespondToProposal,
  canExpireProposal,
  canCancelConfirmedMatch,
  canRescueIntoConfirmedPair,
  canSubmitFeedback,
  getMeetingPhase,
  nextIcsSequence,
  getInterviewState,
  shouldClearInterviewTurnsOnProfileSave,
  canDraftBioFromInterview,
  MemberEligibility,
  ProfileField,
} from "../domain";
import { expandFreeSlots, checkSlots, getNyIsoWeekKey, isNyFriday, WALK_BUFFER_MS } from "../time";
import { encryptCalendarToken, decryptCalendarToken } from "../google-calendar";
import { DateTime } from "luxon";

describe("domain.ts — Verified Core Invariants", () => {
  it("Invariant 1: Priya on Thursday at 4pm is rejected when outside her window or inside an away exception", () => {
    const thu2pm = DateTime.fromISO("2026-12-03T14:00:00", { zone: "America/New_York" }).toMillis();
    const thu4pm = DateTime.fromISO("2026-12-03T16:00:00", { zone: "America/New_York" }).toMillis();
    const thu445pm = thu4pm + 45 * 60 * 1000;
    const thu5pm = DateTime.fromISO("2026-12-03T17:00:00", { zone: "America/New_York" }).toMillis();

    // Window is 2:00-4:00 PM -> 4:00-4:45 PM is rejected
    expect(
      isSlotWithinWindows(thu4pm, thu445pm, [{ startMs: thu2pm, endMs: thu4pm }], [])
    ).toBe(false);

    // Window is 2:00-5:00 PM, but Priya has an away exception 4:15-5:00 PM -> rejected
    const thu415pm = thu4pm + 15 * 60 * 1000;
    expect(
      isSlotWithinWindows(
        thu4pm,
        thu445pm,
        [{ startMs: thu2pm, endMs: thu5pm }],
        [{ startMs: thu415pm, endMs: thu5pm }]
      )
    ).toBe(false);

    // Inside window and outside away exception -> accepted
    expect(
      isSlotWithinWindows(thu2pm, thu2pm + 45 * 60 * 1000, [{ startMs: thu2pm, endMs: thu5pm }], [
        { startMs: thu415pm, endMs: thu5pm },
      ])
    ).toBe(true);
  });

  it("Invariant 2: At most 1 live proposal and at most 2 chats per week", () => {
    expect(canParticipateInNewProposal(0, 0)).toBe(true);
    expect(canParticipateInNewProposal(0, 1)).toBe(true);
    expect(canParticipateInNewProposal(0, 2)).toBe(false);
    expect(canParticipateInNewProposal(1, 0)).toBe(false);
  });

  it("Invariant 3: Rejects overlapping bookings, allows adjacent back-to-back bookings", () => {
    const t0 = 1_700_000_000_000;
    const t45 = t0 + 45 * 60_000;
    const t30 = t0 + 30 * 60_000;
    const t75 = t0 + 75 * 60_000;
    const t90 = t0 + 90 * 60_000;

    expect(hasNoOverlappingBooking(t30, t75, [{ startMs: t0, endMs: t45 }])).toBe(false);
    expect(hasNoOverlappingBooking(t45, t90, [{ startMs: t0, endMs: t45 }])).toBe(true);
  });

  it("Invariant 4: Enforces distinctness, active/opted-in, no same team, no repeat pairs, <= 1 prior pair in trio", () => {
    const makeMember = (id: string, team: string): MemberEligibility => ({
      id,
      team,
      status: "active",
      optedIn: true,
      profileApproved: true,
      liveProposalCount: 0,
      chatsThisWeek: 0,
    });

    const a = makeMember("p_001", "Engineering");
    const b = makeMember("p_002", "Product");
    const c = makeMember("p_003", "Design");
    const a2 = makeMember("p_004", "Engineering");

    // Same team rejected
    expect(validateMatchGroup([a, a2], []).valid).toBe(false);

    // Repeat pair rejected as pair
    expect(validateMatchGroup([a, b], [{ memberA: "p_001", memberB: "p_002" }]).valid).toBe(false);

    // 1 prior pair inside a trio is allowed (familiar anchor + new bridge)
    expect(validateMatchGroup([a, b, c], [{ memberA: "p_001", memberB: "p_002" }]).valid).toBe(true);

    // 2 prior pairs inside a trio is rejected
    expect(
      validateMatchGroup(
        [a, b, c],
        [
          { memberA: "p_001", memberB: "p_002" },
          { memberA: "p_002", memberB: "p_003" },
        ]
      ).valid
    ).toBe(false);
  });

  it("Invariant 5: Match state transitions require unanimous confirmation", () => {
    expect(isValidMatchTransition("proposed", "scheduling", 2, 0)).toBe(true);
    expect(isValidMatchTransition("scheduling", "confirmed", 2, 1)).toBe(false);
    expect(isValidMatchTransition("scheduling", "confirmed", 2, 2)).toBe(true);
    expect(isValidMatchTransition("scheduling", "confirmed", 3, 2)).toBe(false);
    expect(isValidMatchTransition("scheduling", "confirmed", 3, 3)).toBe(true);
    expect(isValidMatchTransition("completed", "confirmed", 2, 2)).toBe(false);
  });

  it("Invariant 6: Intro input assembly strictly strips matching_only fields from other members", () => {
    const fieldsA: ProfileField[] = [
      { key: "obsession", value: "Distributed consensus", visibility: "shareable" },
      { key: "ask", value: "Quietly exploring a pivot out of my team", visibility: "matching_only" },
    ];
    const fieldsB: ProfileField[] = [
      { key: "teachable", value: "Airline revenue pricing", visibility: "shareable" },
      { key: "private_note", value: "Frustrated with Q4 roadmap", visibility: "matching_only" },
    ];

    expect(filterShareableFields(fieldsB)).toHaveLength(1);
    expect(filterShareableFields(fieldsB)[0].key).toBe("teachable");

    const ctx = assembleIntroInputs("p_001", [
      { id: "p_001", name: "Maya", role: "PM", team: "Product", bio: "...", fields: fieldsA },
      { id: "p_002", name: "Raj", role: "Staff Eng", team: "Infra", bio: "...", fields: fieldsB },
    ]);

    // Recipient keeps their own full profile
    expect(ctx.recipient.fields).toHaveLength(2);
    // Other member has ONLY shareable fields
    expect(ctx.others[0].fields).toHaveLength(1);
    expect(ctx.others[0].fields.every((f) => f.visibility === "shareable")).toBe(true);
  });

  it("Invariant 7: Notification rate limit and rationale quote hallucination control", () => {
    expect(isWithinNotificationLimit(2, 3)).toBe(true);
    expect(isWithinNotificationLimit(3, 3)).toBe(false);

    const approved: Record<string, ProfileField[]> = {
      p_001: [{ key: "ask", value: "Pricing usage-based plans for enterprise", visibility: "shareable" }],
    };
    expect(
      verifyRationaleQuotes(
        [{ personId: "p_001", fieldKey: "ask", quote: "usage-based plans" }],
        approved
      ).valid
    ).toBe(true);
    expect(
      verifyRationaleQuotes(
        [{ personId: "p_001", fieldKey: "ask", quote: "quantum computing" }],
        approved
      ).valid
    ).toBe(false);

    // Regression: whitespace-only quote must not pass via "".includes("")
    expect(
      verifyRationaleQuotes(
        [{ personId: "p_001", fieldKey: "ask", quote: "    " }],
        approved,
        ["p_001", "p_002"]
      ).valid
    ).toBe(false);

    // Regression: cross-candidate quote (quoting someone not in action.members) must fail
    expect(
      verifyRationaleQuotes(
        [{ personId: "p_001", fieldKey: "ask", quote: "usage-based plans" }],
        approved,
        ["p_002", "p_003"]
      ).valid
    ).toBe(false);
  });
});

describe("time.ts — DST-safe America/New_York 15-min Grid & Intersection", () => {
  it("expands recurring windows into 45-min slots across DST spring-forward cleanly", () => {
    // Saturday before 2026 US DST spring-forward (Sun Mar 8, 2026)
    const now = DateTime.fromISO("2026-03-07T10:00:00", { zone: "America/New_York" }).toJSDate();
    // Monday 10:00-11:00 AM NY (post-DST = EDT = UTC-4 -> 14:00-15:00 UTC)
    const slots = expandFreeSlots(
      [{ weekday: 1, startLocal: "10:00", endLocal: "11:00" }],
      [],
      [],
      now
    );
    expect(slots.length).toBeGreaterThanOrEqual(2);
    // First Monday is Mar 9, 2026: 10:00 AM EDT = 14:00 UTC
    expect(slots[0].startUtc).toBe("2026-03-09T14:00:00.000Z");
    expect(slots[0].endUtc).toBe("2026-03-09T14:45:00.000Z");
    // 10:15-11:00 AM EDT is the second 45-min slot in a 60-min window
    expect(slots[1].startUtc).toBe("2026-03-09T14:15:00.000Z");
  });

  it("intersects slots across members and identifies the bottleneck member", () => {
    const now = DateTime.fromISO("2026-11-30T09:00:00", { zone: "America/New_York" }).toJSDate();
    const slotsA = expandFreeSlots(
      [
        { weekday: 2, startLocal: "10:00", endLocal: "12:00" },
        { weekday: 4, startLocal: "14:00", endLocal: "16:00" },
      ],
      [],
      [],
      now
    );
    const slotsB = expandFreeSlots(
      [{ weekday: 4, startLocal: "14:30", endLocal: "15:15" }],
      [],
      [],
      now
    );

    const res = checkSlots({ p_001: slotsA, p_002: slotsB });
    expect(res.bottleneckMemberId).toBe("p_002");
    expect(res.sharedSlots.length).toBeGreaterThan(0);
    expect(res.sharedSlots[0].labelNy).toContain("2:30 PM");
  });

  it("applies 15-min walk buffer around external calendar busy blocks, 4-week lookahead, default hours, and per-week caps", () => {
    // Monday Nov 30, 2026 09:00 NY
    const now = DateTime.fromISO("2026-11-30T09:00:00", { zone: "America/New_York" }).toJSDate();
    // Busy meeting on Tue Dec 1, 2026 11:00–12:00 NY -> padded to 10:45–12:15 NY
    const meetingStart = DateTime.fromISO("2026-12-01T11:00:00", { zone: "America/New_York" }).toMillis();
    const meetingEnd = DateTime.fromISO("2026-12-01T12:00:00", { zone: "America/New_York" }).toMillis();

    const padded = padBusyIntervals([{ startMs: meetingStart, endMs: meetingEnd }], WALK_BUFFER_MS);
    expect(padded[0].startMs).toBe(meetingStart - 15 * 60_000);
    expect(padded[0].endMs).toBe(meetingEnd + 15 * 60_000);

    const thisWeekKey = getNyIsoWeekKey(now.getTime());
    const slots = expandFreeSlots(
      [], // empty manual rules -> uses default Mon–Fri 9:30–16:30 NY
      [],
      [],
      now,
      {
        calendarBusy: [{ startMs: meetingStart, endMs: meetingEnd }],
        walkBufferMs: WALK_BUFFER_MS,
        useDefaultHoursWhenEmpty: true,
        // Cap this week at 2 chats; weeks 2..4 should still have slots!
        chatsByWeek: { [thisWeekKey]: 2 },
      }
    );

    // Zero slots in this capped week
    expect(slots.some((s) => getNyIsoWeekKey(s.startMs) === thisWeekKey)).toBe(false);
    // Slots extend into week 4 (at least 21 days out)
    const maxStartMs = slots[slots.length - 1].startMs;
    expect(maxStartMs - now.getTime()).toBeGreaterThan(21 * 24 * 3600_000);

    // Without weekly cap, Tue Dec 1 10:15 AM (ends 11:00 -> hits 10:45 walk buffer) and 12:00 PM (hits 12:15 buffer) are excluded
    const tueSlots = expandFreeSlots(
      [{ weekday: 2, startLocal: "09:30", endLocal: "13:30" }],
      [],
      [],
      now,
      {
        calendarBusy: [{ startMs: meetingStart, endMs: meetingEnd }],
        walkBufferMs: WALK_BUFFER_MS,
      }
    ).filter((s) => s.labelNy.startsWith("Tue Dec 1,"));

    expect(tueSlots.some((s) => s.labelNy.includes("10:00 AM"))).toBe(true); // 10:00–10:45 OK
    expect(tueSlots.some((s) => s.labelNy.includes("10:15 AM"))).toBe(false); // overlaps 10:45 buffer
    expect(tueSlots.some((s) => s.labelNy.includes("12:00 PM"))).toBe(false); // overlaps 12:15 buffer
    expect(tueSlots.some((s) => s.labelNy.includes("12:15 PM"))).toBe(true); // 12:15–1:00 OK
  });

  it("encrypts and decrypts Google Calendar OAuth tokens with AES-256-GCM", () => {
    const secret = "1//0gFakeRefreshToken_Test12345";
    const enc = encryptCalendarToken(secret);
    expect(enc).not.toContain(secret);
    expect(enc.split(".")).toHaveLength(3);
    expect(decryptCalendarToken(enc)).toBe(secret);
  });

  it("Invariant 8: Friday empty-window nudge honors NY Friday boundary, pause status, and calendar connection", () => {
    // Fri Dec 4, 2026 11:30 PM EST = Sat Dec 5, 2026 04:30 UTC -> still Friday in NY
    const friLateNy = DateTime.fromISO("2026-12-04T23:30:00", { zone: "America/New_York" }).toJSDate();
    const thuLateNy = DateTime.fromISO("2026-12-03T23:30:00", { zone: "America/New_York" }).toJSDate();
    expect(isNyFriday(friLateNy)).toBe(true);
    expect(isNyFriday(thuLateNy)).toBe(false);

    // Eligible: Friday + active + optedIn + approved + no Google Cal + 0 manual rules
    expect(shouldSendAvailabilityNudge(true, "active", true, true, false, 0)).toBe(true);
    // Excluded: not Friday, paused, unapproved, connected calendar, or >=1 manual window
    expect(shouldSendAvailabilityNudge(false, "active", true, true, false, 0)).toBe(false);
    expect(shouldSendAvailabilityNudge(true, "paused", true, true, false, 0)).toBe(false);
    expect(shouldSendAvailabilityNudge(true, "active", true, false, false, 0)).toBe(false);
    expect(shouldSendAvailabilityNudge(true, "active", true, true, true, 0)).toBe(false);
    expect(shouldSendAvailabilityNudge(true, "active", true, true, false, 3)).toBe(false);
  });

  it("Invariant 9: Protocol transition safety (expiry mutual exclusion, future-only cancel, 2->3 rescue trio, monotonic ICS)", () => {
    const t0 = 1_700_000_000_000;
    const exp = t0 + 3600_000;

    // Mutual exclusion between respond & expire at every timestamp
    expect(canRespondToProposal("active", t0, exp)).toBe(true);
    expect(canExpireProposal("active", t0, exp)).toBe(false);
    expect(canRespondToProposal("active", exp, exp)).toBe(false);
    expect(canExpireProposal("active", exp, exp)).toBe(true);
    expect(canRespondToProposal("confirmed", t0, exp)).toBe(false);
    expect(canExpireProposal("confirmed", exp, exp)).toBe(false);

    // Future-only cancel
    expect(canCancelConfirmedMatch("confirmed", t0, exp)).toBe(true);
    expect(canCancelConfirmedMatch("confirmed", exp, exp)).toBe(false);
    expect(canCancelConfirmedMatch("failed", t0, exp)).toBe(false);

    // Rescue strictly 2 -> 3 on exact same slot for active opted-in non-member
    expect(canRescueIntoConfirmedPair("confirmed", 2, exp, exp, "active", true, false)).toBe(true);
    expect(canRescueIntoConfirmedPair("confirmed", 3, exp, exp, "active", true, false)).toBe(false); // never 4
    expect(canRescueIntoConfirmedPair("confirmed", 2, exp, exp + 1, "active", true, false)).toBe(false); // slot mismatch
    expect(canRescueIntoConfirmedPair("confirmed", 2, exp, exp, "paused", true, false)).toBe(false);
    expect(canRescueIntoConfirmedPair("confirmed", 2, exp, exp, "active", true, true)).toBe(false); // already member

    // Runtime memberCount guard on isValidMatchTransition
    expect(isValidMatchTransition("scheduling", "confirmed", 0, 0)).toBe(false);
    expect(isValidMatchTransition("scheduling", "confirmed", 4, 4)).toBe(false);

    // Monotonic ICS sequence
    expect(nextIcsSequence(1)).toBe(2);
    expect(nextIcsSequence(2)).toBe(3);

    // Meeting phase & feedback/cancel mutual exclusion
    expect(getMeetingPhase("confirmed", t0, exp)).toBe("upcoming");
    expect(canSubmitFeedback("confirmed", t0, exp)).toBe(false);
    expect(getMeetingPhase("confirmed", exp, exp)).toBe("completed");
    expect(canSubmitFeedback("confirmed", exp, exp)).toBe(true);
    expect(getMeetingPhase("completed", exp, exp)).toBe("completed");
    expect(getMeetingPhase("failed", t0, exp)).toBe("closed");
  });

  it("Invariant 10: Interview session lifecycle & transcript retention contract", () => {
    expect(getInterviewState(false, false, false, false)).toBe("chatting");
    expect(getInterviewState(false, true, false, false)).toBe("chatting"); // no turns yet
    expect(getInterviewState(true, true, false, false)).toBe("ready_to_draft");
    expect(getInterviewState(true, true, true, false)).toBe("drafted_unapproved");
    expect(getInterviewState(true, true, true, true)).toBe("approved");

    // Preserve turns during unapproved review; clear raw transcript on approval
    expect(shouldClearInterviewTurnsOnProfileSave(false)).toBe(false);
    expect(shouldClearInterviewTurnsOnProfileSave(true)).toBe(true);

    // Drafting requires at least one user turn
    expect(canDraftBioFromInterview(0)).toBe(false);
    expect(canDraftBioFromInterview(1)).toBe(true);
  });
});
