# Open Questions — Tertius Mindprint (Stage 4)

**Status:** Stage 4 synthesis (pending Gate G3 review)  
**Purpose:** Genuine operational, policy, and craft questions that **none of the 11 verified sources answers**. These must be decided explicitly by the operator (`@Andrew`), resolved in code/spec revisions, or empirically calibrated via Stage 8 offline evals and production replay (`/api/diag/runs/:id/replay`)—never silently improvised by the model as if they were canon.

---

## A. System Spec Gaps Requiring Owner Policy Decision (`@Andrew`)

### OQ-01. Rescue Trio Consent vs. Unanimous Acceptance (`C4`)
- **Gap:** `system-spec` says when someone loses availability, Tertius tries to fold the stranded person into an existing pending or confirmed pair and "existing members are told a third person is joining" (`CLM-SPEC-027`). Yet `domain.ts` Invariant #5 requires unanimous same-slot acceptance for confirmation (`CLM-SPEC-030`), Invariant #2 allows at most one live proposal per person (`CLM-SPEC-037`), and participants hold an unconditional right to `Pass` (`CLM-SPEC-046`).
- **Decision needed:** Does folding a third person into a *confirmed* pair require re-confirmation from the original two, or is it an unilateral notification with an opt-out link? What is the exact state transition (`confirmed -> scheduling` or in-place update)?
- **Safe default until decided:** Attempt rescue only into *pending* pairs or treat confirmed-pair rescue as a light re-consent flow; if no compatible pair fits, release cleanly and send an honest status update.

### OQ-02. Weekly Cap Accounting & Calendar-Week Boundary (`C2`, `C3`)
- **Gap:** `system-spec` caps chats at 2 per calendar week (`CLM-SPEC-024`, `CLM-SPEC-030`), ideally 1, but does not define whether the calendar week starts Sunday or Monday (`America/New_York`), whether *pending proposals* count against the cap alongside *confirmed bookings*, or how a rescue crossing a week boundary is counted.
- **Decision needed:** Lock exact calendar-week boundary and pending-vs-confirmed counting in `domain.ts`.
- **Safe default until decided:** Treat Monday 00:00 `America/New_York` as week start and count active proposals + confirmed bookings conservatively against the cap.

### OQ-03. "Other Time" vs. "Second Decline" Prompt & Expiry Flag Semantics (`C3`, `C6`)
- **Gap:** `system-spec` specifies max 2 tries on "Other time" before prompting a window update (`CLM-SPEC-036`) and separately says a "second decline on the same match prompts the person to update their windows" (`CLM-SPEC-012`), without clarifying whether `Other time` counts as a decline or what operational effect the 48h `slow_to_respond` flag (`CLM-SPEC-036`) has on future matching priority.
- **Decision needed:** Define exact counter rules in proposal workflow and specify whether `slow_to_respond` decays automatically after a successful accept or time window (so it does not harden into a permanent penalty, `CLM-SPEC-020`).

### OQ-04. Match Brief & Rationale Privacy Leakage Check (`C3`, `C5`)
- **Gap:** `domain.ts` Invariant #6 guarantees that per-recipient intro inputs exclude other members' `matching_only` fields (`CLM-SPEC-030`, `CLM-SPEC-039`). However, Pass 2 `propose_match` rationales quote profile fields (`CLM-SPEC-019`) and the shared `MatchBrief` is fed into every recipient's intro call (`CLM-SPEC-039`). The spec does not state whether `MatchBrief` generation is also restricted to shareable-only fields.
- **Decision needed:** Restrict `MatchBrief` inputs strictly to `shareable` fields of all members (or enforce a code-side filter/audit) so `matching_only` facts can never leak indirectly through the shared brief.

### OQ-05. Diagnostics API Visibility of `matching_only` Fields (`privacy-isolation`)
- **Gap:** `GET /api/diag/users/:id` returns "profile version and fields" (`CLM-SPEC-047`), while Privacy promises "No admin interface" and explicitly excludes only interview transcripts (`CLM-SPEC-046`).
- **Decision needed:** Should `/api/diag/users/:id` redact `matching_only` field values by default (returning only field names + visibility flags), or is operator visibility accepted under `DIAG_TOKEN`?

### OQ-06. Time Zone Edge Cases (`America/New_York` vs. `Person.tz`)
- **Gap:** `system-spec` states "Everyone is in New York, so there is one time zone, `America/New_York`" (`CLM-SPEC-034`), yet `Person` stores a `tz` field and onboarding shows windows "in their own time zone" (`CLM-SPEC-010`). Also unspecified: default cafe timing for same-day or next-morning matches when the "day ahead" deadline (`CLM-SPEC-042`) has already passed.
- **Decision needed:** Confirm single-zone enforcement for v1 (ignoring/fixing `Person.tz` to `America/New_York`) and define default cafe lock behavior for <24h bookings.

---

## B. Craft & Judgment Questions Requiring Eval Calibration (Stage 8 / Replay)

### OQ-07. Same-Status Opener Calibration (`C5`)
- **Gap:** `system-spec` specifies an explicit status rule for *junior/senior* pairs (give the junior an opener where they are the expert, `CLM-SPEC-006`). Neither the spec nor Johnstone/Collins/Parker specifies how to calibrate openers when two participants have **equal senior rank** (risking Collins's two-high-EE clash for center stage, `CLM-COLLINS-019`, or Johnstone's mutual status-undermining, `CLM-JOHNSTONE-010`) or **equal junior rank** (risking timid deference).
- **Safe default until calibrated:** Anchor peer-status openers in a shared curiosity or complementary domain gap where *each* person holds distinct craft knowledge, avoiding zero-sum comparison. Validate via Stage 8 eval scenarios.

### OQ-08. Cold-Start & Small-Pool Onboarding Dynamics (`C2`, `C3`)
- **Gap:** The spec notes "early on there is no pool to report" (`CLM-SPEC-010`) and rejects fixed thresholds (`CLM-SPEC-003`), while Johnson (`CLM-JOHNSON-046`), Roth (`CLM-ROTH-003`), and Gertner (`CLM-GERTNER-040`) all note that small pools struggle to supply niche matches. None of the 11 sources specifies the minimum pool size or wait-time threshold before Tertius should start proposing matches versus sending honest "still gathering the room" holds during launch week.
- **Safe default until calibrated:** Propose immediately whenever a genuine handle-and-gap pair exists even in a 10-person room; otherwise `hold` honestly without fabricating a weak connection, and re-evaluate on every new profile completion.

### OQ-09. Notebook Pruning & Summarization Cadence (`C6`)
- **Gap:** `system-spec` states the notebook is "capped in size and periodically summarized so old reasoning doesn't harden into false certainty" (`CLM-SPEC-020`), and Johnson warns against over-categorizing hunches (`CLM-JOHNSON-020`), but no source specifies the exact token cap, retention window for wait-hypotheses, or when to retire a stale overload assumption.
- **Safe default until calibrated:** Cap notebook entries by token budget, date-stamp every hypothesis with a concrete falsifier/review trigger, and expire wait/overload hypotheses after 2 weeks unless corroborated by fresh snapshot data.

### OQ-10. Optimal Rescue Window & Fallback Timing (`C4`)
- **Gap:** `system-spec` prioritizes rescue over cancellation and selects the slot "nearest the original time" (`CLM-SPEC-027`, `CLM-SPEC-028`), but does not define how far from the original time counts as "nearby" (same day? ±24 hours? same week?), nor how close to the chat start time (e.g., <2 hours before) rescue should be abandoned in favor of a clean reschedule.
- **Safe default until calibrated:** Attempt rescue only within the same calendar week and when >2 hours remain before the target group's slot; otherwise offer a clean reschedule or release back to the pool.

### OQ-11. Intro Note Length & Phone-Screen Budget (`C5`)
- **Gap:** `system-spec` specifies "brief, specific, a little delightful" (`CLM-SPEC-038`) and mobile-first legibility (`CLM-SPEC-049`), and `CLM-SPEC-050` infers scannability before walking to coffee, but no source sets a word-count ceiling or exact formatting template for 1:1 vs. trio intro notes.
- **Safe default until calibrated:** Target ~120–180 words per personal note (readable in <60 seconds on a phone without scrolling past two screens); calibrate with human review in Stage 8 evals.

### OQ-12. Handling Low-Spark Feedback & "Who Else" Nominations (`C6`)
- **Gap:** `system-spec` records `spark (1–5)` and `who_else[]` (`CLM-SPEC-044`), treating nominations as "strong suggestions," but no source specifies: (a) what `spark` score triggers a diagnostic review or notebook adjustment, (b) how to weigh a `who_else` nomination against availability scarcity or a weak handle, and (c) how to extract structural lessons from low-spark feedback without recording personal gossip or permanent negative labels.
- **Safe default until calibrated:** Never store personal criticism or personality labels in the notebook; log only structural matching lessons (e.g., "topic gap too wide without concrete handle") and treat `who_else` as a high-priority shortlist candidate still subject to all `domain.ts` hard filters and handle-and-gap checks.
