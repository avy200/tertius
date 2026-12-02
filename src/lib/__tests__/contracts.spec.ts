/**
 * contracts.spec.ts — I/O Boundary Contract Tests
 *
 * Tests JSON schemas (Tertius Shortlist / Decide / MatchBrief / ProfileDraft)
 * and the canonical `validateActionAgainstSnapshot` gate against adversarial
 * or hallucinated model outputs.
 */

import { describe, it, expect } from "vitest";
import {
  ShortlistOutputSchema,
  DecideOutputSchema,
  MatchBriefOutputSchema,
  ProfileDraftOutputSchema,
} from "@/lib/agent/schemas";
import { extractJsonFromText } from "@/lib/model";
import { validateActionAgainstSnapshot } from "@/lib/agent/validate";
import { buildSignedLink, signToken, verifyToken } from "@/lib/auth";
import { GET as exchangeLinkGet } from "@/app/api/auth/link/route";
import { normalizePhone, TelnyxOtpVerifier } from "@/lib/otp";
import { sanitizeSmsTextForCarrier } from "@/lib/notifier";
import type { RoomSnapshot } from "@/lib/agent/snapshot";

const BASE_SNAPSHOT: RoomSnapshot = {
  generatedAt: "2026-12-01T14:00:00.000Z",
  snapshotHash: "test-hash",
  estimatedTokens: 300,
  counts: { totalActiveApproved: 3, needingAction: 3, inLiveProposal: 0 },
  changesSinceLastRun: [],
  peopleNeedingAction: [
    {
      id: "p_001",
      team: "Product",
      seniority: "mid",
      ask: "Pricing usage-based plans",
      obsession: "Fair monetization",
      teachable: "WTP interviews",
      tags: ["pricing"],
      calendarConnected: true,
      freeWindowsSummary: "Thu Dec 3 (2:00 PM–4:00 PM)",
      freeSlotCount: 5,
      availabilityBreadth: "moderate",
      chatsThisWeek: 0,
      chatsByWeek: {},
      hasLiveProposal: false,
      waitingDays: 3,
      slowResponder: false,
      pastPartnerIds: [],
      recentFeedbackSummary: null,
    },
    {
      id: "p_002",
      team: "Data",
      seniority: "senior",
      ask: "Visualizing forecast uncertainty",
      obsession: "Simple heuristics",
      teachable: "Airline revenue management",
      tags: ["pricing", "data"],
      calendarConnected: true,
      freeWindowsSummary: "Thu Dec 3 (2:00 PM–4:00 PM)",
      freeSlotCount: 5,
      availabilityBreadth: "moderate",
      chatsThisWeek: 0,
      chatsByWeek: {},
      hasLiveProposal: false,
      waitingDays: 2,
      slowResponder: false,
      pastPartnerIds: [],
      recentFeedbackSummary: null,
    },
    {
      id: "p_003",
      team: "Product",
      seniority: "senior",
      ask: "Roadmap alignment",
      obsession: "Onboarding",
      teachable: "Activation funnels",
      tags: ["product"],
      calendarConnected: false,
      freeWindowsSummary: "Thu Dec 3 (2:00 PM–4:00 PM)",
      freeSlotCount: 5,
      availabilityBreadth: "moderate",
      chatsThisWeek: 0,
      chatsByWeek: {},
      hasLiveProposal: false,
      waitingDays: 1,
      slowResponder: false,
      pastPartnerIds: [],
      recentFeedbackSummary: null,
    },
  ],
  otherParticipants: [],
  priorPairs: [],
  notebook: { summary: null, entries: [] },
};

describe("I/O Boundary Contract Tests (Tertius JSON Schemas)", () => {
  it("extracts JSON cleanly from fenced markdown model output", () => {
    const raw = '```json\n{"actions":[{"type":"note","text":"Holding p_003 for next week"}]}\n```';
    const parsed = DecideOutputSchema.parse(extractJsonFromText(raw));
    expect(parsed.actions).toHaveLength(1);
    expect(parsed.actions[0].type).toBe("note");
  });

  it("rejects names instead of stable IDs (p_xxx) in Shortlist and Decide schemas", () => {
    expect(() =>
      ShortlistOutputSchema.parse({
        candidates: [
          {
            members: ["Maya Lin", "Raj Patel"],
            handle: "Both care about pricing",
            gap: "Product vs Data",
            draftReasoning: "Strong offer-meets-ask alignment.",
          },
        ],
      })
    ).toThrow(/stable ID/i);

    expect(() =>
      DecideOutputSchema.parse({
        actions: [
          {
            type: "hold",
            personId: "Maya",
            reason: "Waiting for a stronger match",
          },
        ],
      })
    ).toThrow(/stable ID/i);
  });

  it("validates MatchBrief and ProfileDraft contracts strictly", () => {
    const brief = MatchBriefOutputSchema.parse({
      whyThisGroup: "Maya's usage-based pricing ask meets Raj's airline yield management offer.",
      openers: [
        "Start with how airline seat-bucket rules translate to SaaS usage tiers.",
        "Swap notes on where simple heuristics beat complex models.",
      ],
      deeperQuestion: "Where does math stop helping and human judgment have to take over?",
    });
    expect(brief.openers).toHaveLength(2);

    expect(() =>
      ProfileDraftOutputSchema.parse({
        bio: "Too short",
        tags: [],
        fields: [],
      })
    ).toThrow();
  });

  it("canonical validator rejects hallucinated slots, fabricated quotes, same-team pairs, and double-proposals", () => {
    const validSlot = "2026-12-03T19:30:00.000Z";
    const hallucinatedSlot = "2026-12-04T15:00:00.000Z";

    const slotsByPerson = {
      p_001: [{ startUtc: validSlot }],
      p_002: [{ startUtc: validSlot }],
      p_003: [{ startUtc: validSlot }],
    };

    const fullProfilesByPerson = {
      p_001: {
        fields: [
          { key: "ask", value: "Pricing usage-based plans for enterprise", visibility: "shareable" as const },
        ],
      },
      p_002: {
        fields: [
          { key: "teachable", value: "Airline revenue management in 20 minutes", visibility: "shareable" as const },
        ],
      },
    };

    // 1. Valid proposal passes
    const good = validateActionAgainstSnapshot(
      {
        type: "propose_match",
        members: ["p_001", "p_002"],
        trioOrigin: "pair",
        slotsUtc: [validSlot],
        rationale: "Offer meets ask on pricing.",
        rationaleQuotes: [{ personId: "p_001", fieldKey: "ask", quote: "usage-based plans" }],
      },
      { snapshot: BASE_SNAPSHOT, slotsByPerson, fullProfilesByPerson }
    );
    expect(good.valid).toBe(true);

    // 2. Hallucinated slot rejected
    const badSlot = validateActionAgainstSnapshot(
      {
        type: "propose_match",
        members: ["p_001", "p_002"],
        trioOrigin: "pair",
        slotsUtc: [hallucinatedSlot],
        rationale: "Offer meets ask on pricing.",
        rationaleQuotes: [{ personId: "p_001", fieldKey: "ask", quote: "usage-based plans" }],
      },
      { snapshot: BASE_SNAPSHOT, slotsByPerson, fullProfilesByPerson }
    );
    expect(badSlot.valid).toBe(false);
    expect(badSlot.reason).toMatch(/not in code-computed free slots/i);

    // 3. Fabricated quote rejected
    const badQuote = validateActionAgainstSnapshot(
      {
        type: "propose_match",
        members: ["p_001", "p_002"],
        trioOrigin: "pair",
        slotsUtc: [validSlot],
        rationale: "Both love astrophysics.",
        rationaleQuotes: [{ personId: "p_001", fieldKey: "ask", quote: "astrophysics" }],
      },
      { snapshot: BASE_SNAPSHOT, slotsByPerson, fullProfilesByPerson }
    );
    expect(badQuote.valid).toBe(false);
    expect(badQuote.reason).toMatch(/not found/i);

    // 4. Same-team pair rejected
    const sameTeam = validateActionAgainstSnapshot(
      {
        type: "propose_match",
        members: ["p_001", "p_003"],
        trioOrigin: "pair",
        slotsUtc: [validSlot],
        rationale: "Both in Product.",
        rationaleQuotes: [{ personId: "p_001", fieldKey: "ask", quote: "usage-based plans" }],
      },
      { snapshot: BASE_SNAPSHOT, slotsByPerson }
    );
    expect(sameTeam.valid).toBe(false);
    expect(sameTeam.reason).toMatch(/share team/i);

    // 5. Person already proposed earlier in the same run rejected
    const doubleProp = validateActionAgainstSnapshot(
      {
        type: "propose_match",
        members: ["p_001", "p_002"],
        trioOrigin: "pair",
        slotsUtc: [validSlot],
        rationale: "Second proposal in same run.",
        rationaleQuotes: [{ personId: "p_001", fieldKey: "ask", quote: "usage-based plans" }],
      },
      {
        snapshot: BASE_SNAPSHOT,
        slotsByPerson,
        alreadyProposedInRun: new Set(["p_001"]),
      }
    );
    expect(doubleProp.valid).toBe(false);
    expect(doubleProp.reason).toMatch(/live proposal/i);
  });

  it("Auth token verification enforces path scope and never crashes on mismatched signature length", () => {
    const scoped = signToken("p_001", 3600, "/proposal/prop_abc");
    expect(verifyToken(scoped, "/proposal/prop_abc")?.sub).toBe("p_001");
    // Scoped SMS link must NOT authorize another path like /api/settings
    expect(verifyToken(scoped, "/api/settings")).toBeNull();
    // Malformed / short signature must return null (never throw RangeError from timingSafeEqual)
    expect(verifyToken(`${scoped.split(".")[0]}.short`)).toBeNull();
  });

  it("normalizePhone enforces US NANP validity and formats E.164 consistently", () => {
    expect(normalizePhone("(646)415-2245")).toBe("+16464152245");
    expect(normalizePhone("646-415-2245")).toBe("+16464152245");
    expect(normalizePhone("16464152245")).toBe("+16464152245");
    expect(normalizePhone("+1 646 415 2245")).toBe("+16464152245");
    expect(normalizePhone("+442079460958")).toBe("+442079460958");
    // Invalid NANP area codes / exchanges or junk strings rejected
    expect(normalizePhone("0000000000")).toBeNull();
    expect(normalizePhone("1234567890")).toBeNull();
    expect(normalizePhone("(646)111-2222")).toBeNull();
    expect(normalizePhone("555-0100")).toBeNull();
  });

  it("TelnyxOtpVerifier sends and verifies codes against the Telnyx Verify API contract", async () => {
    const calls: Array<{ url: string; body: Record<string, unknown> }> = [];
    const fakeFetch: typeof fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, body: JSON.parse(String(init?.body ?? "{}")) });
      if (url.endsWith("/actions/verify")) {
        return new Response(JSON.stringify({ data: { response_code: "accepted" } }), { status: 200 });
      }
      return new Response(JSON.stringify({ data: { id: "ver_123" } }), { status: 200 });
    }) as typeof fetch;

    const verifier = new TelnyxOtpVerifier("KEY_TEST", "PROF_TEST", fakeFetch);
    const sendRes = await verifier.sendVerificationCode("+16464152245");
    expect(sendRes.sent).toBe(true);
    expect(calls[0].url).toBe("https://api.telnyx.com/v2/verifications/sms");
    expect(calls[0].body).toEqual({
      phone_number: "+16464152245",
      verify_profile_id: "PROF_TEST",
    });

    const ok = await verifier.verifyCode("+16464152245", "123456");
    expect(ok).toBe(true);
    expect(calls[1].url).toContain("%2B16464152245/actions/verify");
    expect(calls[1].body).toEqual({ code: "123456", verify_profile_id: "PROF_TEST" });
  });

  it("sanitizeSmsTextForCarrier strips localhost URLs in dev while preserving HTTPS prod links", () => {
    const dev = sanitizeSmsTextForCarrier(
      "Tertius found you a match. Accept: http://localhost:3000/proposal/p_1?t=abc"
    );
    expect(dev.hasLocalhostUrl).toBe(true);
    expect(dev.smsText).not.toContain("localhost");
    expect(dev.smsText).toContain("open Tertius to view");

    const prod = sanitizeSmsTextForCarrier(
      "Tertius found you a match. Accept: https://tertius.app/proposal/p_1?t=abc"
    );
    expect(prod.hasLocalhostUrl).toBe(false);
    expect(prod.smsText).toContain("https://tertius.app/proposal/p_1?t=abc");
  });

  it("SMS action link (/api/auth/link) sets HttpOnly session cookie, redirects to scoped path, and blocks open redirects", async () => {
    const link = buildSignedLink("/proposal/prop_abc", "p_001");
    expect(link).toContain("/api/auth/link?t=");

    const res = await exchangeLinkGet(new Request(link));
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toMatch(/\/proposal\/prop_abc$/);
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("tertius_session=");
    expect(setCookie.toLowerCase()).toContain("httponly");

    // Extract cookie token and confirm it verifies back to p_001
    const match = setCookie.match(/tertius_session=([^;]+)/);
    expect(match).not.toBeNull();
    expect(verifyToken(match![1])?.sub).toBe("p_001");

    // Tampered token or open-redirect scope must redirect to / without setting a session cookie
    const evilToken = signToken("p_001", 600, "//evil.example/phish");
    const evilRes = await exchangeLinkGet(
      new Request(`http://localhost:3000/api/auth/link?t=${encodeURIComponent(evilToken)}`)
    );
    expect(evilRes.status).toBe(302);
    expect(evilRes.headers.get("location")).toMatch(/\/$/);
    expect(evilRes.headers.get("set-cookie")).toBeNull();
  });

  it("validateActionAgainstSnapshot rejects model-authored send_message targeting paused, opted-out, or unknown members", () => {
    const ok = validateActionAgainstSnapshot(
      { type: "send_message", personId: "p_001", text: "Quick check-in on your coffee hours." },
      { snapshot: BASE_SNAPSHOT, slotsByPerson: {} }
    );
    expect(ok.valid).toBe(true);

    const blocked = validateActionAgainstSnapshot(
      { type: "send_message", personId: "p_paused_999", text: "Hey, come back!" },
      { snapshot: BASE_SNAPSHOT, slotsByPerson: {} }
    );
    expect(blocked.valid).toBe(false);
    expect(blocked.reason).toContain("paused, opted-out, or unknown");
  });
});
