"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

type SlideId = "story" | "architecture" | "mind" | "proofs" | "lifecycle" | "matching" | "admin";

const SLIDES: Array<{ id: SlideId; num: string; label: string; title: string; subtitle: string }> = [
  {
    id: "story",
    num: "01",
    label: "Story",
    title: "The goal: a genuinely great coffee chat.",
    subtitle:
      "Tertius iungens — the third who joins. Pairing unstructured human signal with fluid live schedules, backed by formal proofs instead of mock-heavy unit-test sprawl.",
  },
  {
    id: "architecture",
    num: "02",
    label: "Architecture",
    title: "MIT Axiomatic Design Matrix (DP1–DP7)",
    subtitle:
      "Strictly lower-triangular dependency graph (∀ i < j, M[i][j] = 0) and zero cycles — statically proven across every file in src/ on every test run.",
  },
  {
    id: "mind",
    num: "03",
    label: "The Mind",
    title: "Mindprinting v2: Split Modalities & Two-Pass Engine",
    subtitle:
      "One shared core compiled from 601 distilled canon claims (26.3 KB, Gate G5 4/4) split into a sandboxed Interview Modality and a whole-room Matching Modality.",
  },
  {
    id: "proofs",
    num: "04",
    label: "Proofs",
    title: "Proof-Carrying Lean Verification",
    subtitle:
      "Zero mock-heavy unit-test creep. Formal Dafny proofs, static architecture laws, real Postgres concurrency races, and behavioral evals.",
  },
  {
    id: "lifecycle",
    num: "05",
    label: "Lifecycle",
    title: "State Machines, Privacy & Same-Slot Rescue",
    subtitle:
      "Total, terminating state transitions with Postgres FOR UPDATE serialization, automatic cafe assignment, and 2 → 3 rescue trios.",
  },
  {
    id: "matching",
    num: "06",
    label: "Matching",
    title: "Fuzzy Relational Matching Meets Deterministic Code",
    subtitle:
      "Human chemistry is non-linear; calendar math is rigid. Tertius lets an LLM make the fuzzy relational leap, then locks every slot, cap, and quote in verified TypeScript.",
  },
  {
    id: "admin",
    num: "07",
    label: "Admin API",
    title: "Diagnostics & Ops Admin API (/api/diag/**)",
    subtitle:
      "12 bearer-authenticated endpoints for live health, room snapshots, dry-run validation, run provenance & replay, and match analytics — statically barred from reading private interview transcripts.",
  },
];

interface LayerInfo {
  dp: string;
  index: number;
  name: string;
  fr: string;
  files: string[];
  rule: string;
  color: string;
}

const DP_LAYERS: LayerInfo[] = [
  {
    dp: "DP1",
    index: 0,
    name: "Pure Verified Core",
    fr: "Business invariants, NY 15-min slot math, single env config, pure Zod schemas",
    files: ["src/lib/domain.ts", "src/lib/time.ts", "src/lib/env.ts", "src/lib/agent/schemas.ts"],
    rule: "Zero I/O, zero DB, zero SDKs; M[1][2..7] = 0. Verified by Dafny (40 verified, 0 errors).",
    color: "#73daca",
  },
  {
    dp: "DP2",
    index: 1,
    name: "Persistence & External Adapters",
    fr: "Drizzle Postgres schema, single Model contract, Redis holds, encrypted Google Calendar free/busy",
    files: ["src/db/schema.ts", "src/lib/model.ts", "src/lib/redis.ts", "src/lib/google-calendar.ts", "src/lib/calendar.ts"],
    rule: "Sole Anthropic SDK owner in model.ts; AES-256-GCM read-only free/busy only.",
    color: "#7aa2f7",
  },
  {
    dp: "DP3",
    index: 2,
    name: "Identity, OTP & SMS Transport",
    fr: "Scoped HMAC sessions, constant-time auth wrappers, Telnyx Verify OTP, Textbelt/Telnyx outbound SMS",
    files: ["src/lib/auth.ts", "src/lib/otp.ts", "src/lib/notifier.ts"],
    rule: "notifier.ts never owns OTP or auth state; withUserAuth / withDiagAuth enforced statically.",
    color: "#7aa2f7",
  },
  {
    dp: "DP4",
    index: 3,
    name: "Agent Cognitive Primitives",
    fr: "Compiled mindprint loader, room snapshot & theme cloud, canonical validator, interview, intros, cafe rotation",
    files: ["src/lib/agent/mindprint.ts", "snapshot.ts", "validate.ts", "interview.ts", "intros.ts", "cafes.ts"],
    rule: "interview.ts is strictly sandboxed (zero DB/pool/matching access); intros strip matching_only fields via domain.ts.",
    color: "#e0af68",
  },
  {
    dp: "DP5",
    index: 4,
    name: "Proposal & Booking State Machine",
    fr: "Atomic accepts, sorted-ID FOR UPDATE locks, auto cafe assignment, timer sweeps, cancel & rescue fold-in",
    files: ["src/lib/agent/proposals.ts"],
    rule: "Zero external I/O inside db.transaction(); never imports intros.ts, cafes.ts, or runner.ts.",
    color: "#e0af68",
  },
  {
    dp: "DP6",
    index: 5,
    name: "Two-Pass Matching Orchestrator",
    fr: "Pass 1 Shortlist → code-computed slot bridge → Pass 2 Decide → verified gate → post-cancel rescue",
    files: ["src/lib/agent/runner.ts"],
    rule: "Every AI action passes validateActionAgainstSnapshot() + verbatim quote grounding before any write.",
    color: "#73daca",
  },
  {
    dp: "DP7",
    index: 6,
    name: "Thin HTTP & UI Shell",
    fr: "Next.js App Router pages (single-window AppShell) and thin Route Handlers",
    files: ["src/app/**/page.tsx", "src/app/api/**/route.ts", "src/components/**"],
    rule: "/api/** never imports src/lib/model.ts directly; /api/diag/** never touches interview_turns.",
    color: "#e2eaf6",
  },
];

const DAFNY_INVARIANTS = [
  {
    num: "01",
    name: "Slot Within Windows & Walk Buffer",
    fn: "isSlotWithinWindows / padBusyIntervals",
    proof: "Every 45-min coffee slot falls strictly inside available windows, outside away exceptions, and respects 15-min walk buffers around calendar events.",
  },
  {
    num: "02",
    name: "Live Invite & Weekly Cap",
    fn: "canParticipateInNewProposal",
    proof: "A member enters a new invite iff liveProposalCount < 1 AND chatsThisWeek < 2 (evaluated per target ISO week across the 4-week lookahead).",
  },
  {
    num: "03",
    name: "Zero Overlapping Bookings",
    fn: "hasNoOverlappingBooking",
    proof: "No two 45-min bookings for the same person can overlap in time — enforced mathematically in domain.ts and serialized via sorted FOR UPDATE locks.",
  },
  {
    num: "04",
    name: "Cross-Disciplinary Group Diversity",
    fn: "validateMatchGroup",
    proof: "Groups are strictly size 2 or 3, all active/opted-in/approved, zero same-team members, no repeated pairs, and at most 1 prior pair inside a trio.",
  },
  {
    num: "05",
    name: "Unanimous Confirmation & Termination",
    fn: "isValidMatchTransition",
    proof: "scheduling → confirmed requires acceptedForSlotCount === memberCount (2 ≤ memberCount ≤ 3). Terminal states (completed, failed) have zero outgoing edges.",
  },
  {
    num: "06",
    name: "Visibility Isolation Boundary",
    fn: "filterShareableFields / assembleIntroInputs",
    proof: "Before any LLM intro call, every other member's matching_only fields (private notes, matching_brief) are provably stripped.",
  },
  {
    num: "07",
    name: "Per-Person SMS Rate Limit",
    fn: "isWithinNotificationLimit",
    proof: "Outbound notifications strictly stay below the per-person sliding window cap.",
  },
  {
    num: "08",
    name: "Friday Availability Nudge",
    fn: "shouldSendAvailabilityNudge",
    proof: "Nudges fire iff NY Friday, active, opted-in, approved, no connected calendar, and zero manual windows.",
  },
  {
    num: "09",
    name: "Protocol Mutual Exclusion, Meeting Phase & Rescue",
    fn: "canRespondToProposal / canExpireProposal / canCancelConfirmedMatch / canSubmitFeedback / getMeetingPhase / canRescueIntoConfirmedPair",
    proof: "Respond/expire and cancel/feedback are strictly mutually exclusive at every timestamp: before slotUtc a meeting is 'upcoming' (Cancel only), at or after slotUtc it is 'completed' (Feedback only). Trio rescue grows strictly 2 → 3 on the exact same slot with monotonic ICS sequence.",
  },
  {
    num: "10",
    name: "Interview Lifecycle & Transcript Retention",
    fn: "getInterviewState / shouldClearInterviewTurnsOnProfileSave / canDraftBioFromInterview",
    proof: "Raw interview transcripts are preserved while reviewing an unapproved draft (so users can jump back to chat) and cleared immediately upon bio approval.",
  },
];

export default function BlueprintPage() {
  const [slideIdx, setSlideIdx] = useState(0);
  const [selectedDp, setSelectedDp] = useState(0);
  const [selectedInv, setSelectedInv] = useState(8);

  const slide = SLIDES[slideIdx];

  function goToSlide(nextIdx: number) {
    const clamped = Math.max(0, Math.min(SLIDES.length - 1, nextIdx));
    setSlideIdx(clamped);
    const id = SLIDES[clamped]?.id;
    if (id && typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${id}`);
    }
  }

  useEffect(() => {
    const syncFromHash = () => {
      const raw = window.location.hash.replace(/^#/, "").toLowerCase();
      if (!raw) return;
      const idx = SLIDES.findIndex((s) => s.id === raw);
      if (idx >= 0) setSlideIdx(idx);
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        setSlideIdx((i) => {
          const next = Math.min(SLIDES.length - 1, i + 1);
          window.history.replaceState(null, "", `#${SLIDES[next].id}`);
          return next;
        });
      } else if (e.key === "ArrowLeft") {
        setSlideIdx((i) => {
          const next = Math.max(0, i - 1);
          window.history.replaceState(null, "", `#${SLIDES[next].id}`);
          return next;
        });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeLayer = DP_LAYERS[selectedDp];
  const activeInvariant = DAFNY_INVARIANTS[selectedInv];

  return (
    <AppShell
      size="lg"
      hideNav
      top={
        <div className="space-y-3 border-b border-[#243154] pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <Link href="/" className="chrome-title text-[19px] leading-none sm:text-[22px]">
                TERTIUS
              </Link>
              <span className="pixel-chip pixel-chip-mint">Blueprint Deck</span>
            </div>
            <div className="flex items-center gap-4">
              <a
                href="https://github.com/avy200/tertius"
                target="_blank"
                rel="noreferrer"
                className="font-dos inline-flex items-center gap-1.5 text-[16px] uppercase tracking-[0.08em] text-[#8c9bb8] transition hover:text-[#e2eaf6]"
              >
                <svg
                  viewBox="0 0 16 16"
                  width="15"
                  height="15"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
                </svg>
                <span>GitHub</span>
              </a>
              <Link
                href="/"
                className="font-dos text-[16px] uppercase tracking-[0.1em] text-[#7aa2f7] hover:text-[#73daca]"
              >
                ← Try the app
              </Link>
            </div>
          </div>

          <nav aria-label="Blueprint sections" className="flex flex-wrap gap-1.5">
            {SLIDES.map((s, idx) => {
              const active = idx === slideIdx;
              return (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    goToSlide(idx);
                  }}
                  className={`font-dos border px-3 py-1.5 text-[16px] uppercase tracking-[0.08em] transition ${
                    active
                      ? "border-[#73daca] bg-[#73daca]/15 text-[#e2eaf6]"
                      : "border-[#243154] bg-[#0b1020] text-[#8c9bb8] hover:border-[#7aa2f7]/60 hover:text-[#e2eaf6]"
                  }`}
                >
                  <span className="mr-1.5 text-[#73daca]">{s.num}</span>
                  {s.label}
                </a>
              );
            })}
          </nav>
        </div>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={slideIdx === 0}
            onClick={() => goToSlide(slideIdx - 1)}
            className="pixel-btn-secondary px-4 disabled:opacity-35"
          >
            ← Prev
          </button>
          <p className="font-dos text-[16px] tracking-[0.1em] text-[#8c9bb8]">
            {slide.num} / 0{SLIDES.length} · Use ← / → keys
          </p>
          {slideIdx < SLIDES.length - 1 ? (
            <button
              type="button"
              onClick={() => goToSlide(slideIdx + 1)}
              className="pixel-btn pixel-btn-compact px-5"
            >
              Next →
            </button>
          ) : (
            <Link href="/" className="pixel-btn pixel-btn-compact inline-flex items-center px-5">
              Sign in &amp; try it →
            </Link>
          )}
        </div>
      }
    >
      <div className="space-y-5 pb-2">
        {/* Slide header */}
        <header className="pixel-panel px-5 py-5 sm:px-6">
          <p className="font-dos text-[15px] uppercase tracking-[0.14em] text-[#73daca]">
            Section {slide.num} · {slide.label}
          </p>
          <h1 className="phosphor font-dos mt-1 text-[30px] leading-tight text-[#e2eaf6] sm:text-[36px]">
            {slide.title}
          </h1>
          <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-[#8c9bb8]">
            {slide.subtitle}
          </p>
        </header>

        {/* SLIDE 01: STORY */}
        {slide.id === "story" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { k: "44", v: "Dafny proofs verified" },
                { k: "15", v: "Static architecture laws" },
                { k: "601", v: "Distilled canon claims" },
                { k: "45m", v: "Curated coffee out of office" },
              ].map((stat) => (
                <div key={stat.v} className="pixel-card p-4">
                  <p className="phosphor font-dos text-[32px] leading-none text-[#73daca]">
                    {stat.k}
                  </p>
                  <p className="mt-1.5 text-[11.5px] leading-snug text-[#8c9bb8]">{stat.v}</p>
                </div>
              ))}
            </div>

            {/* The Core Challenge: Structured Fluid vs Unstructured Set */}
            <div className="pixel-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-dos text-[16px] uppercase tracking-[0.14em] text-[#7aa2f7]">
                  The Core Challenge · Bridging Two Opposite Data Shapes
                </p>
                <span className="text-[11.5px] text-[#8c9bb8]">
                  Good coffee chats need both rich human signal and exact real-world timing
                </span>
              </div>
              <div className="mt-3.5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <div className="border border-[#243154] bg-[#0b1020] p-4">
                  <span className="pixel-chip pixel-chip-amber">Unstructured · Set Data</span>
                  <h2 className="font-dos mt-2.5 text-[21px] text-[#e2eaf6]">
                    Who you are (and what sparks you)
                  </h2>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                    Dropdown surveys flatten people into job titles. Great matches need real
                    texture—craft, side obsessions, current questions, and private matching notes.
                    That signal is mostly stable once captured, so{" "}
                    <span className="text-[#e2eaf6]">interviewing</span> is the highest-signal way
                    in—paired with <span className="text-[#e2eaf6]">write-your-own</span> and{" "}
                    <span className="text-[#e2eaf6]">hybrid AI-edit</span> paths for anyone who
                    prefers direct control.
                  </p>
                </div>
                <div className="border border-[#243154] bg-[#0b1020] p-4">
                  <span className="pixel-chip pixel-chip-mint">Structured · Fluid Data</span>
                  <h2 className="font-dos mt-2.5 text-[21px] text-[#e2eaf6]">
                    When 45 minutes actually opens up
                  </h2>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                    Calendars shift hourly: meetings move, DST shifts, walk buffers matter, and
                    weekly caps must hold. Connect{" "}
                    <span className="text-[#e2eaf6]">read-only Google Calendar free/busy</span>, or
                    stay privacy-first with{" "}
                    <span className="text-[#e2eaf6]">manual coffee windows</span> that Tertius
                    automatically rolls forward each week (with a Friday nudge if next week is
                    empty).
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <div className="pixel-card p-5">
                <span className="pixel-chip pixel-chip-blue">01 · Parallel Modalities</span>
                <h2 className="font-dos mt-3 text-[21px] text-[#e2eaf6]">
                  Interview, self-write, or hybrid
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Start with a 2-minute dinner-party chat so Tertius drafts your portrait, write
                  your own bio verbatim (hooks extracted automatically), or edit the AI draft
                  anytime. Private matching preferences stay strictly invisible to other members.
                </p>
              </div>
              <div className="pixel-card p-5">
                <span className="pixel-chip pixel-chip-mint">02 · Privacy &amp; Rolling Slots</span>
                <h2 className="font-dos mt-3 text-[21px] text-[#e2eaf6]">
                  Calendar optional, never nagged
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Prefer not to link Google Calendar? Enter your own recurring windows and Tertius
                  rolls them forward week-to-week automatically. Linked calendars use encrypted
                  read-only free/busy only—event titles and attendees are never read.
                </p>
              </div>
              <div className="pixel-card p-5">
                <span className="pixel-chip pixel-chip-amber">03 · Proofs Over Mock Sprawl</span>
                <h2 className="font-dos mt-3 text-[21px] text-[#e2eaf6]">
                  Edge cases proven, not patched
                </h2>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Double-bookings, 48h expiry races, last-minute cancel rescues (2 → 3 trios), and
                  privacy leaks aren&apos;t guarded by sprawling brittle mocks—they are enforced by{" "}
                  <span className="text-[#e2eaf6]">44 Dafny proofs</span>,{" "}
                  <span className="text-[#e2eaf6]">15 static architecture laws</span>, and real
                  Postgres concurrency tests.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 02: INTERACTIVE ARCHITECTURE & MIT AXIOMATIC DESIGN MATRIX */}
        {slide.id === "architecture" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left: 7x7 Lower-Triangular Matrix */}
              <div className="pixel-card flex flex-col justify-between p-4 sm:p-5 lg:col-span-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-dos text-[19px] uppercase tracking-[0.1em] text-[#73daca]">
                      7×7 Adjacency Matrix
                    </h2>
                    <span className="text-[11px] text-[#8c9bb8]">∀ i &lt; j, M[i][j] = 0</span>
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#8c9bb8]">
                    Strictly lower-triangular proof — click any row to inspect.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-8 gap-1 text-center font-dos text-[14px]">
                  <div />
                  {DP_LAYERS.map((l) => (
                    <div key={`h-${l.dp}`} className="py-1 text-[#8c9bb8]">
                      {l.dp}
                    </div>
                  ))}
                  {DP_LAYERS.map((row) => (
                    <div key={`r-${row.dp}`} className="contents">
                      <button
                        type="button"
                        onClick={() => setSelectedDp(row.index)}
                        className={`py-1.5 text-left transition ${
                          row.index === selectedDp
                            ? "text-[#73daca]"
                            : "text-[#8c9bb8] hover:text-[#e2eaf6]"
                        }`}
                      >
                        {row.dp}
                      </button>
                      {DP_LAYERS.map((col) => {
                        const upper = col.index > row.index;
                        const diag = col.index === row.index;
                        const hi = row.index === selectedDp;
                        return (
                          <button
                            key={`${row.dp}-${col.dp}`}
                            type="button"
                            onClick={() => setSelectedDp(row.index)}
                            className={`py-1.5 transition ${
                              upper
                                ? "bg-[#06080f] text-[#3a486b]"
                                : diag
                                  ? hi
                                    ? "bg-[#73daca] text-[#06080f]"
                                    : "bg-[#243154] text-[#73daca]"
                                  : hi
                                    ? "bg-[#7aa2f7]/35 text-[#e2eaf6]"
                                    : "bg-[#121a30] text-[#7aa2f7]"
                            }`}
                          >
                            {upper ? "0" : diag ? "■" : "✓"}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Right: Interactive 7-Layer Stack */}
              <div className="pixel-card p-4 sm:p-5 lg:col-span-7">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-dos text-[19px] uppercase tracking-[0.1em] text-[#73daca]">
                    Layers (DP1–DP7)
                  </h2>
                  <span className="text-[11px] text-[#8c9bb8]">Click any layer to inspect</span>
                </div>

                <div className="mt-3 space-y-1.5">
                  {DP_LAYERS.map((layer) => {
                    const isSelected = layer.index === selectedDp;
                    const canDepend = layer.index < selectedDp;
                    return (
                      <button
                        key={layer.dp}
                        type="button"
                        onClick={() => setSelectedDp(layer.index)}
                        className={`flex w-full items-center justify-between gap-3 border px-3.5 py-2 text-left transition ${
                          isSelected
                            ? "border-[#73daca] bg-[#73daca]/15"
                            : canDepend
                              ? "border-[#7aa2f7]/50 bg-[#7aa2f7]/8"
                              : "border-[#243154] bg-[#06080f]/80 hover:border-[#7aa2f7]/60"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="font-dos text-[18px] font-bold"
                            style={{ color: layer.color }}
                          >
                            {layer.dp}
                          </span>
                          <span className="text-[13px] text-[#e2eaf6]">{layer.name}</span>
                        </div>
                        <span className="font-dos text-[14px] uppercase tracking-[0.08em] text-[#8c9bb8]">
                          {isSelected ? "selected" : canDepend ? "allowed dep" : "blocked ↑"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Bottom: Full-Width Selected Layer Inspector */}
            <div className="pixel-panel p-5">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                <div className="md:col-span-7">
                  <span className="pixel-chip pixel-chip-mint">{activeLayer.dp} Inspector</span>
                  <h3 className="phosphor font-dos mt-2.5 text-[26px] leading-tight text-[#e2eaf6]">
                    {activeLayer.name}
                  </h3>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-[#e2eaf6]/90">
                    {activeLayer.fr}
                  </p>
                  <div className="mt-3.5 border-t border-[#243154] pt-3">
                    <p className="font-dos text-[15px] uppercase tracking-[0.1em] text-[#e0af68]">
                      Computed Constraint
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                      {activeLayer.rule}
                    </p>
                  </div>
                </div>

                <div className="md:col-span-5 md:border-l md:border-[#243154] md:pl-5">
                  <p className="font-dos text-[15px] uppercase tracking-[0.1em] text-[#7aa2f7]">
                    Authoritative Files
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {activeLayer.files.map((f) => (
                      <li
                        key={f}
                        className="border border-[#243154] bg-[#06080f]/90 px-2.5 py-1.5 text-[12px] text-[#73daca]"
                      >
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 03: THE MIND & TWO-PASS ENGINE */}
        {slide.id === "mind" && (
          <div className="space-y-4">
            <div className="pixel-card overflow-x-auto p-4 sm:p-5">
              <svg
                viewBox="0 0 880 330"
                className="w-full min-w-[640px]"
                role="img"
                aria-label="Mindprinting v2 Split Modality and Two-Pass Matching Flow"
              >
                <defs>
                  <marker id="arrowMint" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#73daca" />
                  </marker>
                  <marker id="arrowBlue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#7aa2f7" />
                  </marker>
                </defs>

                {/* Shared Core */}
                <rect x="20" y="18" width="840" height="58" fill="#0d1323" stroke="#73daca" strokeWidth="2" />
                <text x="40" y="42" fill="#73daca" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  SHARED MINDPRINT CORE (26.3 KB compiled · 601 canon claims · Gate G5 4/4 PASS)
                </text>
                <text x="40" y="62" fill="#8c9bb8" fontSize="12" fontFamily="monospace">
                  core.md + voice.md + rules.md  →  compiled deterministically via scripts/compile-mindprint.py
                </text>

                {/* Split arrows */}
                <line x1="220" y1="76" x2="220" y2="112" stroke="#7aa2f7" strokeWidth="2" markerEnd="url(#arrowBlue)" />
                <line x1="640" y1="76" x2="640" y2="112" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrowMint)" />

                {/* Left: Interview Modality */}
                <rect x="20" y="116" width="390" height="196" fill="#0b1020" stroke="#7aa2f7" strokeWidth="2" />
                <text x="38" y="142" fill="#7aa2f7" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  INTERVIEW MODALITY (SANDBOXED)
                </text>
                <text x="38" y="166" fill="#e2eaf6" fontSize="12" fontFamily="monospace">
                  • Streaming 2-beat wrap-up (or write-your-own bio)
                </text>
                <text x="38" y="188" fill="#e2eaf6" fontSize="12" fontFamily="monospace">
                  • Anonymized room theme cloud (tags only, 0 names)
                </text>
                <text x="38" y="210" fill="#e2eaf6" fontSize="12" fontFamily="monospace">
                  • Bounded web search (1 lookup, public nouns only)
                </text>
                <text x="38" y="232" fill="#e2eaf6" fontSize="12" fontFamily="monospace">
                  • Zero pool / snapshot / matching table access
                </text>
                <rect x="38" y="250" width="354" height="46" fill="#06080f" stroke="#243154" />
                <text x="50" y="270" fill="#73daca" fontSize="11.5" fontFamily="monospace">
                  OUTPUT: Public Bio (shareable)
                </text>
                <text x="50" y="287" fill="#e0af68" fontSize="11.5" fontFamily="monospace">
                  + Private Matching Brief (matching_only)
                </text>

                {/* Right: Matching Modality */}
                <rect x="440" y="116" width="420" height="196" fill="#0b1020" stroke="#73daca" strokeWidth="2" />
                <text x="458" y="142" fill="#73daca" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  MATCHING MODALITY (TWO-PASS ENGINE)
                </text>

                <rect x="458" y="156" width="180" height="44" fill="#06080f" stroke="#7aa2f7" />
                <text x="468" y="175" fill="#e2eaf6" fontSize="11.5" fontFamily="monospace">
                  Pass 1: Shortlist
                </text>
                <text x="468" y="191" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  Anonymized IDs only
                </text>

                <line x1="638" y1="178" x2="664" y2="178" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrowMint)" />

                <rect x="668" y="156" width="174" height="44" fill="#06080f" stroke="#e0af68" />
                <text x="678" y="175" fill="#e0af68" fontSize="11.5" fontFamily="monospace">
                  Code Bridge
                </text>
                <text x="678" y="191" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  45m slots + 15m buffer
                </text>

                <line x1="755" y1="200" x2="755" y2="222" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrowMint)" />

                <rect x="668" y="226" width="174" height="44" fill="#06080f" stroke="#7aa2f7" />
                <text x="678" y="245" fill="#e2eaf6" fontSize="11.5" fontFamily="monospace">
                  Pass 2: Decide
                </text>
                <text x="678" y="261" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  Verbatim quote proofs
                </text>

                <line x1="668" y1="248" x2="642" y2="248" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrowMint)" />

                <rect x="458" y="226" width="180" height="44" fill="#06080f" stroke="#73daca" />
                <text x="468" y="245" fill="#73daca" fontSize="11.5" fontFamily="monospace">
                  Verified Gate
                </text>
                <text x="468" y="261" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  domain.ts + validate.ts
                </text>

                <text x="458" y="295" fill="#8c9bb8" fontSize="11" fontFamily="monospace">
                  → Unanimous Confirm → Auto Cafe + Individualized Intros
                </text>
              </svg>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#73daca]">Why two passes + code bridge?</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  LLMs are great at spotting non-obvious human bridges and terrible at timezone DST
                  arithmetic. Pass 1 proposes candidate groups; deterministic TypeScript computes
                  exact 45-minute calendar intersections; Pass 2 selects only from verified slots
                  with verbatim profile quotes.
                </p>
              </div>
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#e0af68]">Why split modalities?</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Structural noninterference: the Interview Modality physically cannot query
                  snapshots, proposals, names, or individual profiles — it only receives a flat
                  list of anonymized topic tags (the room theme cloud) as a subtle compass, making
                  accidental cross-user leakage impossible by construction.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 04: FORMAL VERIFICATION LADDER */}
        {slide.id === "proofs" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="pixel-card p-4 sm:p-5 lg:col-span-7">
              <h2 className="font-dos text-[19px] uppercase tracking-[0.1em] text-[#73daca]">
                9 Dafny-Verified Invariants (40 verified, 0 errors)
              </h2>
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {DAFNY_INVARIANTS.map((inv, idx) => {
                  const active = idx === selectedInv;
                  return (
                    <button
                      key={inv.num}
                      type="button"
                      onClick={() => setSelectedInv(idx)}
                      className={`border px-3 py-2 text-left transition ${
                        active
                          ? "border-[#73daca] bg-[#73daca]/15"
                          : "border-[#243154] bg-[#06080f]/80 hover:border-[#7aa2f7]/60"
                      }`}
                    >
                      <p className="font-dos text-[17px] leading-tight text-[#e2eaf6]">
                        <span className="mr-1.5 text-[#73daca]">{inv.num}</span>
                        {inv.name}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 border-t border-[#243154] pt-3">
                <span className="pixel-chip pixel-chip-mint">Invariant {activeInvariant.num}</span>
                <p className="mt-2 font-dos text-[18px] text-[#7aa2f7]">{activeInvariant.fn}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#e2eaf6]/90">
                  {activeInvariant.proof}
                </p>
              </div>
            </div>

            <div className="space-y-3 lg:col-span-5">
              <div className="pixel-card p-4">
                <span className="pixel-chip pixel-chip-blue">Tier 2 · Static Laws</span>
                <h3 className="font-dos mt-2 text-[20px] text-[#e2eaf6]">
                  15 Architectural Proofs
                </h3>
                <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                  Enforces 7×7 lower-triangular DAG, zero direct env reads outside env.ts, zero
                  Anthropic SDK outside model.ts, withUserAuth / withDiagAuth on every route,
                  constant-time cron auth, and sorted .orderBy() on every FOR UPDATE lock.
                </p>
              </div>
              <div className="pixel-card p-4">
                <span className="pixel-chip pixel-chip-mint">Tier 3 · Real Postgres</span>
                <h3 className="font-dos mt-2 text-[20px] text-[#e2eaf6]">
                  3 Live Concurrency Races
                </h3>
                <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                  Runs real SQL races against Postgres: simultaneous accepts, concurrent 2 → 3
                  trio-rescue fold-ins with monotonic icsSequence, and expiry-sweep vs accept
                  mutual exclusion.
                </p>
              </div>
              <div className="pixel-card p-4">
                <span className="pixel-chip pixel-chip-amber">Tier 4 · Behavioral Evals</span>
                <h3 className="font-dos mt-2 text-[20px] text-[#e2eaf6]">
                  17 Interview &amp; Matching Cases
                </h3>
                <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                  Tests voice cadence, honest holds, scarce-slot placement, trio bridging, and zero
                  fabricated rationale quotes under compiled mindprint hashes.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 05: STATE MACHINES & RESCUE */}
        {slide.id === "lifecycle" && (
          <div className="space-y-4">
            <div className="pixel-card overflow-x-auto p-4 sm:p-5">
              <svg
                viewBox="0 0 880 280"
                className="w-full min-w-[640px]"
                role="img"
                aria-label="Tertius Match and Proposal State Machine with Same-Slot Rescue"
              >
                <defs>
                  <marker id="arrM" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#73daca" />
                  </marker>
                  <marker id="arrA" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#e0af68" />
                  </marker>
                  <marker id="arrR" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#e08289" />
                  </marker>
                </defs>

                {/* Scheduling */}
                <rect x="24" y="42" width="185" height="68" fill="#0d1323" stroke="#7aa2f7" strokeWidth="2" />
                <text x="40" y="68" fill="#7aa2f7" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  SCHEDULING
                </text>
                <text x="40" y="88" fill="#8c9bb8" fontSize="11" fontFamily="monospace">
                  SMS invite sent (48h)
                </text>
                <text x="40" y="102" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  Redis slot holds active
                </text>

                {/* Arrow to Confirmed */}
                <line x1="209" y1="76" x2="294" y2="76" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrM)" />
                <text x="216" y="64" fill="#73daca" fontSize="10.5" fontFamily="monospace">
                  unanimous
                </text>
                <text x="224" y="94" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  FOR UPDATE
                </text>

                {/* Confirmed */}
                <rect x="298" y="42" width="215" height="68" fill="#0d1323" stroke="#73daca" strokeWidth="2" />
                <text x="314" y="68" fill="#73daca" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  CONFIRMED
                </text>
                <text x="314" y="88" fill="#e2eaf6" fontSize="11" fontFamily="monospace">
                  Auto Herald Sq cafe + .ics
                </text>
                <text x="314" y="102" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  Individualized intros sent
                </text>

                {/* Arrow to Completed */}
                <line x1="513" y1="76" x2="614" y2="76" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrM)" />
                <text x="530" y="64" fill="#73daca" fontSize="10.5" fontFamily="monospace">
                  feedback
                </text>

                {/* Completed */}
                <rect x="618" y="42" width="230" height="68" fill="#0b1020" stroke="#73daca" strokeWidth="2" strokeDasharray="5,3" />
                <text x="634" y="68" fill="#73daca" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  COMPLETED (terminal)
                </text>
                <text x="634" y="88" fill="#8c9bb8" fontSize="11" fontFamily="monospace">
                  Spark score recorded
                </text>
                <text x="634" y="102" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  Zero outgoing transitions
                </text>

                {/* Pass/Expire down to Failed */}
                <line x1="116" y1="110" x2="116" y2="176" stroke="#e08289" strokeWidth="2" markerEnd="url(#arrR)" />
                <text x="124" y="148" fill="#e08289" fontSize="10.5" fontFamily="monospace">
                  pass / 48h expiry
                </text>

                {/* Failed */}
                <rect x="24" y="180" width="210" height="68" fill="#0b1020" stroke="#e08289" strokeWidth="2" strokeDasharray="5,3" />
                <text x="40" y="206" fill="#e08289" fontSize="14" fontFamily="monospace" fontWeight="bold">
                  FAILED (terminal)
                </text>
                <text x="40" y="226" fill="#8c9bb8" fontSize="11" fontFamily="monospace">
                  Bookings &amp; holds cleared
                </text>
                <text x="40" y="240" fill="#8c9bb8" fontSize="10.5" fontFamily="monospace">
                  Card removed from /home
                </text>

                {/* Cancel arrow from Confirmed -> Rescue */}
                <line x1="405" y1="110" x2="405" y2="176" stroke="#e0af68" strokeWidth="2" markerEnd="url(#arrA)" />
                <text x="415" y="148" fill="#e0af68" fontSize="10.5" fontFamily="monospace">
                  cancel (future slot only)
                </text>

                {/* Same-Slot Rescue Box */}
                <rect x="298" y="180" width="550" height="68" fill="#0d1323" stroke="#e0af68" strokeWidth="2" />
                <text x="316" y="205" fill="#e0af68" fontSize="13.5" fontFamily="monospace" fontWeight="bold">
                  AUTOMATIC SAME-SLOT RESCUE (POST-COMMIT)
                </text>
                <text x="316" y="224" fill="#e2eaf6" fontSize="11.5" fontFamily="monospace">
                  1. Join existing confirmed pair at exact slot (2 → 3 trio, bump icsSequence, refresh all 3 intros)
                </text>
                <text x="316" y="241" fill="#8c9bb8" fontSize="11.5" fontFamily="monospace">
                  2. Or invite a fresh cross-team 1:1 at that exact slot  ·  3. Or log priority notebook rescue
                </text>
              </svg>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#73daca]">Zero external I/O inside SQL tx</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Postgres commits state first (with deterministic sorted-ID row locks). Redis
                  holds, LLM intro generation, and SMS dispatch always run post-commit so a network
                  blip can never leave a transaction dangling.
                </p>
              </div>
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#7aa2f7]">Ready to experience it?</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Head back to the sign-in screen, verify with your mobile number, do a 2-minute
                  chat (or write your own bio), and let Tertius find your next coffee.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 06: HYBRID MATCHING ENGINE (AND SECONDARY DAILY CRON) */}
        {slide.id === "matching" && (
          <div className="space-y-4">
            <div className="pixel-card overflow-x-auto p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-dos text-[16px] tracking-[0.14em] text-[#73daca]">
                  HYBRID MATCHING ENGINE · FUZZY LLM ↔ DETERMINISTIC CODE
                </p>
                <span className="text-[11.5px] text-[#8c9bb8]">
                  Amber = fuzzy relational LLM · Mint = deterministic verified code
                </span>
              </div>
              <svg
                viewBox="0 0 880 300"
                className="mt-4 w-full min-w-[640px]"
                role="img"
                aria-label="Tertius hybrid fuzzy LLM and deterministic code matching pipeline"
              >
                <defs>
                  <marker id="arrCM" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#73daca" />
                  </marker>
                  <marker id="arrCA" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
                    <path d="M0,0 L8,4 L0,8 Z" fill="#e0af68" />
                  </marker>
                </defs>

                {/* Stage 1: Pass 1 Fuzzy LLM */}
                <rect x="14" y="24" width="194" height="126" fill="#0d1323" stroke="#e0af68" strokeWidth="2" />
                <text x="26" y="47" fill="#e0af68" fontSize="12" fontFamily="monospace" fontWeight="bold">
                  01 · PASS 1 (FUZZY LLM)
                </text>
                <text x="26" y="68" fill="#e2eaf6" fontSize="10.5" fontFamily="monospace">
                  Whole room (IDs, no names)
                </text>
                <text x="26" y="85" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Non-linear spark judgment
                </text>
                <text x="26" y="101" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • 1 handle + 1 gap / ask
                </text>
                <text x="26" y="117" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Scarce &amp; waiting first
                </text>
                <text x="26" y="135" fill="#e0af68" fontSize="10" fontFamily="monospace">
                  → Shortlist OR honest hold
                </text>

                <line x1="208" y1="87" x2="232" y2="87" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrCM)" />

                {/* Stage 2: Code Bridge (Deterministic) */}
                <rect x="236" y="24" width="194" height="126" fill="#0d1323" stroke="#73daca" strokeWidth="2" />
                <text x="248" y="47" fill="#73daca" fontSize="12" fontFamily="monospace" fontWeight="bold">
                  02 · CODE BRIDGE (PURE)
                </text>
                <text x="248" y="68" fill="#e2eaf6" fontSize="10.5" fontFamily="monospace">
                  Deterministic time.ts math
                </text>
                <text x="248" y="85" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Exact 45-min overlaps
                </text>
                <text x="248" y="101" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • 15-min walk buffers
                </text>
                <text x="248" y="117" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • 4-wk lookahead + caps
                </text>
                <text x="248" y="135" fill="#73daca" fontSize="10" fontFamily="monospace">
                  → Load full approved bios
                </text>

                <line x1="430" y1="87" x2="454" y2="87" stroke="#e0af68" strokeWidth="2" markerEnd="url(#arrCA)" />

                {/* Stage 3: Pass 2 Grounded LLM */}
                <rect x="458" y="24" width="194" height="126" fill="#0d1323" stroke="#e0af68" strokeWidth="2" />
                <text x="470" y="47" fill="#e0af68" fontSize="12" fontFamily="monospace" fontWeight="bold">
                  03 · PASS 2 (GROUNDED)
                </text>
                <text x="470" y="68" fill="#e2eaf6" fontSize="10.5" fontFamily="monospace">
                  Final decision + synthesis
                </text>
                <text x="470" y="85" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Picks 2–3 computed slots
                </text>
                <text x="470" y="101" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Cites verbatim quotes
                </text>
                <text x="470" y="117" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Drops 0-overlap pairs
                </text>
                <text x="470" y="135" fill="#e0af68" fontSize="10" fontFamily="monospace">
                  → Typed JSON actions
                </text>

                <line x1="652" y1="87" x2="676" y2="87" stroke="#73daca" strokeWidth="2" markerEnd="url(#arrCM)" />

                {/* Stage 4: Verified Gate */}
                <rect x="680" y="24" width="186" height="126" fill="#0d1323" stroke="#73daca" strokeWidth="2" />
                <text x="692" y="47" fill="#73daca" fontSize="12" fontFamily="monospace" fontWeight="bold">
                  04 · VERIFIED GATE
                </text>
                <text x="692" y="68" fill="#e2eaf6" fontSize="10.5" fontFamily="monospace">
                  domain.ts (44 Dafny proofs)
                </text>
                <text x="692" y="85" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Cross-team &amp; repeat check
                </text>
                <text x="692" y="101" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Substring quote verifier
                </text>
                <text x="692" y="117" fill="#8c9bb8" fontSize="10" fontFamily="monospace">
                  • Zero double-bookings
                </text>
                <text x="692" y="135" fill="#73daca" fontSize="10" fontFamily="monospace">
                  → DB → Redis → SMS
                </text>

                {/* Secondary strip: Daily Cron & Cadence */}
                <rect x="14" y="186" width="852" height="94" fill="#0b1020" stroke="#2c3e68" strokeWidth="2" />
                <text x="30" y="210" fill="#7aa2f7" fontSize="12.5" fontFamily="monospace" fontWeight="bold">
                  HOW IT RUNS (SECONDARY) · DAILY CRON, SWEEPS &amp; DURABLE ON-DEMAND JOBS
                </text>
                <text x="30" y="231" fill="#e2eaf6" fontSize="11" fontFamily="monospace">
                  • Daily Cron (vercel.json 0 13 * * *, constant-time CRON_SECRET): runs 24h/48h proposal timer sweeps &amp;
                </text>
                <text x="30" y="247" fill="#8c9bb8" fontSize="11" fontFamily="monospace">
                    Friday Invariant 8 nudges in parallel, then invokes runTertiusMatching() with persistent notebook / wake_me memory.
                </text>
                <text x="30" y="266" fill="#73daca" fontSize="11" fontFamily="monospace">
                  • On-demand (/home demo &amp; /api/diag/runs): durable 202 Accepted + Next.js after() + agent_runs stage polling.
                </text>
              </svg>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#e0af68]">Why fuzzy, non-linear matching?</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Tag overlap and cosine similarity flatten people into identical keywords. Real
                  coffee chemistry is oblique—one person&apos;s craft or{" "}
                  <span className="text-[#e2eaf6]">offer</span> collides with another&apos;s live{" "}
                  <span className="text-[#e2eaf6]">ask</span> across totally different teams. The
                  LLM reads the whole room holistically and can honestly{" "}
                  <span className="font-mono text-[#e2eaf6]">hold</span> instead of forcing a weak
                  pair.
                </p>
              </div>
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#73daca]">Why mix unstructured + structured?</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Pure LLMs hallucinate timezones, double-book calendars, and invent quotes; pure
                  deterministic rules miss human sparks. Splitting them lets each layer do what
                  it&apos;s unbeatable at: the LLM judges <span className="text-[#e2eaf6]">who</span>{" "}
                  and <span className="text-[#e2eaf6]">why</span>, pure TypeScript computes{" "}
                  <span className="text-[#e2eaf6]">when</span>, and Dafny-verified{" "}
                  <span className="font-mono text-[#e2eaf6]">domain.ts</span> vetoes any invalid
                  action.
                </p>
              </div>
              <div className="pixel-card p-4">
                <p className="font-dos text-[18px] text-[#7aa2f7]">Cron &amp; memory (secondary)</p>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Once a morning (<span className="font-mono text-[#e2eaf6]">0 13 * * *</span>),
                  Vercel Cron sweeps 24h/48h invite timers and Friday empty-window nudges, then
                  wakes the matching engine. Between runs, Tertius writes hypotheses and{" "}
                  <span className="font-mono text-[#e2eaf6]">wake_me</span> dates to its notebook so
                  nothing falls through the cracks.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* SLIDE 07: ADMIN / DIAGNOSTICS API */}
        {slide.id === "admin" && (
          <div className="space-y-4">
            {/* Auth & Privacy Guarantees */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="pixel-card p-4">
                <span className="pixel-chip pixel-chip-mint">Constant-Time Bearer Auth</span>
                <p className="font-dos mt-2.5 text-[18px] text-[#e2eaf6]">withDiagAuth wrapper</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                  Every <span className="font-mono text-[#e2eaf6]">/api/diag/**</span> route is
                  wrapped in <span className="font-mono text-[#73daca]">withDiagAuth</span>{" "}
                  (statically enforced by <span className="font-mono text-[#e2eaf6]">architecture.spec.ts</span>).
                  Validates <span className="font-mono text-[#e2eaf6]">Authorization: Bearer &lt;DIAG_TOKEN&gt;</span>{" "}
                  with length-checked constant-time equality; fails closed with{" "}
                  <span className="font-mono text-[#e2eaf6]">404</span> if{" "}
                  <span className="font-mono text-[#e2eaf6]">DIAG_ENABLED</span> is off.
                </p>
              </div>
              <div className="pixel-card p-4">
                <span className="pixel-chip pixel-chip-amber">Transcript Firewall</span>
                <p className="font-dos mt-2.5 text-[18px] text-[#e2eaf6]">Zero raw chat access</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                  A static architecture law guarantees no route under{" "}
                  <span className="font-mono text-[#e2eaf6]">/api/diag/**</span> can ever query or
                  return <span className="font-mono text-[#e0af68]">interview_turns</span>. Ops can
                  inspect approved profiles, slots, and run provenance without ever reading private
                  onboarding conversations.
                </p>
              </div>
              <div className="pixel-card p-4">
                <span className="pixel-chip pixel-chip-blue">Quick Start (curl)</span>
                <pre className="mt-2.5 overflow-x-auto border border-[#243154] bg-[#06080f] p-2.5 font-mono text-[11px] leading-relaxed text-[#73daca]">
{`curl -s https://tertius-one.vercel.app/api/diag/health \\
  -H "Authorization: Bearer $DIAG_TOKEN"`}
                </pre>
                <p className="mt-1.5 text-[11.5px] text-[#8c9bb8]">
                  Same bearer header works across all 12 endpoints below.
                </p>
              </div>
            </div>

            {/* 12 Endpoints Reference Table */}
            <div className="pixel-card overflow-x-auto p-4 sm:p-5">
              <p className="font-dos text-[16px] uppercase tracking-[0.14em] text-[#7aa2f7]">
                All 12 Admin / Diagnostics Endpoints
              </p>
              <table className="mt-3 w-full min-w-[640px] border-collapse text-left text-[12px]">
                <thead>
                  <tr className="border-b border-[#243154] font-dos text-[14px] uppercase tracking-[0.08em] text-[#8c9bb8]">
                    <th className="py-2 pr-3">Method</th>
                    <th className="py-2 pr-3">Endpoint</th>
                    <th className="py-2">What It Returns / Does</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1e2a4a]/80">
                  {[
                    {
                      m: "GET",
                      p: "/api/diag/health",
                      d: "Postgres + Redis ping, missing env summary, git commit SHA, compiled mindprint version & timestamp.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/snapshot",
                      d: "Exact anonymized whole-room snapshot + deterministic snapshotHash that Tertius Pass 1 sees.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/slots",
                      d: "Computed 45-min free slots (with 15-min walk buffers & 4-week caps) for any ?members=id1,id2.",
                    },
                    {
                      m: "POST",
                      p: "/api/diag/validate",
                      d: "Dry-runs candidate DecideOutput JSON through Zod + domain.ts + verbatim quote verification without writing.",
                    },
                    {
                      m: "GET / POST",
                      p: "/api/diag/runs",
                      d: "GET lists latest 25 agent_runs (cost, model, counts). POST triggers a live or dryRun matching pass.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/runs/[id]",
                      d: "Full provenance artifact for one run: input snapshot, Pass 1 shortlist, computed slots, Pass 2 output, rejections.",
                    },
                    {
                      m: "POST",
                      p: "/api/diag/runs/[id]/replay",
                      d: "Replays a historical run against its exact frozen snapshot (optionally with an override model) in dry-run mode.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/users",
                      d: "Directory of all participants (status, team, bio approval, calendar sync, weekly chat counts — zero raw transcripts).",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/users/[id]",
                      d: "Single participant inspect: approved profile fields, availability rules, bookings, and recent notifications.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/matches",
                      d: "All matches with member IDs, status, slot, assigned cafe, rationale quotes, and proposal state.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/reports/matches",
                      d: "Aggregated funnel analytics (?from=&to=): status counts, acceptance rate, avg hours to confirm, pair vs trio, spark score.",
                    },
                    {
                      m: "GET",
                      p: "/api/diag/logs/matching",
                      d: "Chronological matching audit log combining recent agent_runs, notebook entries, and outbound SMS delivery logs.",
                    },
                  ].map((row) => (
                    <tr key={row.p} className="align-top">
                      <td className="py-2 pr-3 font-mono text-[11px] font-semibold text-[#73daca] whitespace-nowrap">
                        {row.m}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11.5px] text-[#e2eaf6] whitespace-nowrap">
                        {row.p}
                      </td>
                      <td className="py-2 text-[#8c9bb8] leading-relaxed">{row.d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
