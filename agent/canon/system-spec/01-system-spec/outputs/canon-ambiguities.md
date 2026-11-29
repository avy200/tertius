# Canon Ambiguities — Tertius System Spec

Internal tensions, gaps and scope limits in `Tertius — System Spec (Top Level).md`. Labels: **Spec-Gap** (silent), **Spec-Tension** (two passages pull apart), **Scope-Limit**. Resolutions below are not made; they are flagged for the owner (@Andrew) or Stage 4. Nothing here is a spec rule.

## A. Internal tensions and gaps

**A1. Weekly cap: hard limit vs. aim (Spec-Tension).** "At most two chats per person per week, ideally one" (L105), while the hard filter says "nobody over their weekly limit" (L103) and invariant 2 says "at most two chats in any calendar week" (L223). "Weekly limit" is never numerically defined in the filter line; the reading "= 2" is Agent-Inferred. Also unclear whether the cap counts confirmed only, or proposed/pending ones too (a pending match holds a slot).

**A2. "Calendar week" vs. lookahead window (Spec-Gap).** The lookahead "now through the end of next week … lines up with the weekly cap" (L126), but week start day (Sun/Mon), and how a rescue crossing a week boundary counts, are unspecified.

**A3. Time zone: one zone vs. per-person zone (Spec-Tension).** "Everyone is in New York, so there is one time zone" (L124) yet Person has a `tz` field (L198) and availability is "in their own time zone" (L22). Remote or traveling colleagues are unaddressed.

**A4. "Other time" tries vs. "second decline" prompt (Spec-Tension).** Other time: "at most two tries" then update windows (L136); separately "A second decline on the same match prompts the person to update their windows" (L30). Whether "Other times" counts as a decline, and whether Pass counts, is not stated.

**A5. Hold semantics (Spec-Gap).** Three "holds": the `hold(person, reason)` action (L71, a Tertius decision to wait), Redis "soft holds" on slots (L133), and "held" slots excluded from the grid (L127). The spec never states whether `hold` interacts with soft holds. Name collision risk for the model.

**A6. Rescue vs. one live proposal (Spec-Tension).** Rescue folds a stranded person into another group, including "pending or confirmed" matches (L112), but invariants require one live proposal per person (L223) and unanimous same-slot acceptance for confirmation (L226). The spec does not say how a confirmed pair absorbs a third (re-confirmation from existing members? their consent?) beyond "told a third person is joining" (L112). Notably "told" is not "asked"; yet the person's Pass right (L239) and "Rank stays at the door" (L14) pull the other way.

**A7. Match states vs. proposal states (Spec-Gap).** Match states: proposed → scheduling → confirmed, completed or failed (L226). Pass, expiry, and reschedule flows (L137-L140) have no named transition (does a rescue move confirmed → scheduling? what is "failed" vs. release?). Valid transitions beyond the list are not enumerated.

**A8. Booking uniqueness vs. no-overlap (Scope-Limit).** Booking is "Unique per person and slot, so double-booking is impossible" (L205), but slots are on a 15-minute grid with 45-minute chats (L127); uniqueness on a start instant alone would not prevent overlap. Invariant 3 (L224) covers it in `domain.ts`; the table's claim is stronger than its mechanism.

**A9. Debounce window and event loss (Spec-Gap).** "Events are debounced (Redis SET NX, 60-second expiry) so a burst triggers one run" (L57). It is not said whether an event arriving during an in-flight run triggers a follow-up run, or whether state changes between snapshot and execution are re-validated (only booking re-checks holds, L140).

**A10. Quote-check scope (Spec-Gap).** "Every rationale must quote a specific profile field" (L76) — Pass 1 sees compact cards (L68), Pass 2 full profiles (L62). Which representation is the quote checked against, and whether matching-only fields may be quoted in a rationale (rationales are stored on Match, L203, and shown in the diag API, L253) is unstated. Intro isolation is handled separately (L149, L227).

**A11. Diagnostics visibility of private fields (Spec-Tension).** `GET /api/diag/users/:id` returns "profile version and fields" (L252), which presumably include matching-only fields; privacy section says "No admin interface" (L240) and promises only that transcripts stay hidden (L246). Operator access to matching-only fields is neither endorsed nor forbidden.

**A12. Which Tertius sees which fields (Spec-Gap).** Cards carry "ask, obsession, teachable topic, tags" (L68); visibility flags are only described for intros (L21, L236). Matching-only fields are clearly visible to Tertius; the spec states no restriction.

**A13. Snapshot of people mid-proposal (Spec-Gap).** "People needing action" (L67) is not defined; whether people with a live proposal appear, and how Tertius avoids proposing to them (L140), is left to code.

**A14. No rounds and no thresholds vs. numbers (Spec-Tension, mild).** L11 rejects fixed thresholds, but L105, L136-L138 specify fixed numbers (24h, 48h, two tries, two per week). These are operational, not matching, thresholds; the boundary is implicit.

**A15. Default cafe and the cafe-change rule (Spec-Gap).** "Anyone can change it until an hour before" (L163) but default fires "if nobody has picked a day ahead" (L165); the time the default is computed, and what happens for same-day or next-morning chats, is unspecified. Rescue changes group composition but cafe/order handling is not addressed.

**A16. Trio proposal slot rule (Spec-Gap).** Pass 2 slot options for a trio require all three share a slot (L109-L110); the spec doesn't state a fallback when two of three share more slots (e.g. downgrade to pair).

**A17. Feedback and anonymity (Spec-Gap).** Feedback includes "who_else[]" (L207); how nominations are weighed against hard filters (team, prior pair) is unstated, though code filters still apply. Spark is 1-5 (L207) but no threshold for "unusually strong" (L105) is defined.

**A18. Scope-Limit: the spec contains no Tertius persona text.** Voice is described in one sentence (L144) and by implication in notifications (L25). The spec specifies how, not what to say, for hold notes, kind notes (L116) and "send_message" copy; those are craft questions for Stage 4 and later.

**A19. Scope-Limit: interview behavior.** The spec lists topics (L21) but gives no method, depth, or safety boundary for the interview; the competency contract (C1) assumes boundaries (no therapy) that the spec doesn't state.

**A20. Scope-Limit: early-stage reality.** "Early on there is no pool to report" (L22) and cold-start behavior (few profiles, sparse availability) are not addressed beyond "wait" judgments (L114).

**A21. Operational items stated as to-do.** "Check that each is open and has seating before launch; some listings may be out of date" (L167), and "confirm your organization's settings" on Anthropic data training (L241) are unverified external facts at spec time. `[vintage]`.

## B. Cross-source tensions to carry to Stage 4

Stage 3 isolates sources; these are recorded, not resolved. They map to the seeded disagreements in MINDPRINT-PROCESS §5.

1. **Match sooner vs. wait for a thicker market.** Spec: "Sooner always wins … a chat this week beats a slightly better one next month" (L114), and no rounds (L11). Expected tension with Roth (thickness/waiting) — to be examined when Roth is distilled. Spec wins on policy.
2. **Matching optimization vs. engineered serendipity.** Spec uses "one handle and one gap" and offer-meets-ask (L13, L100), which reads as a preference-clearing aim [Agent-Inferred], plus "dose of novelty" (L99) — to be set against Busch/Johnson.
3. **Curated exclusion vs. open inclusion.** Spec has all roster members opted in and a ~100-person open room (L7, L20) with no curation; Parker's purposeful narrowing may conflict.
4. **Emotional depth vs. workplace safety.** Spec: interview asks for "past lives and side interests" and a "question they wish people asked them" (L21); no clinical or vulnerability guidance. Ecker/Turkle depth to be bounded at Stage 4; spec contains no authority to go deeper than peer-level coffee.
5. **Status.** Spec: junior gets an expert opener (L101) and rank is hidden until confirmation (L14). Johnstone/Holleman status mechanics may suggest naming status dynamics; the spec hides rank pre-confirmation.
6. **Trio as familiar base plus newcomer** (L107, L112) versus Parker/Collins on group size and ritual energy; spec treats 2-3 as the full range (L225).
7. **Shareable-only intros** (L149) versus craft canon advice to make introductions specific and personal; the privacy rule bounds specificity.
8. **Pass 1 compact cards (~150 tokens)** (L68) versus one-level-deeper (competency contract C1, not the spec) interview richness: profile depth available to matching is limited by card size.
9. **Handling of "who else" suggestions** (L116: strong suggestions): whether Roth-style stability/preference logic should bound them is open.

> B5-B9 are hypotheses about sources not yet distilled: no authority, not cross-canon conclusions. Only B1-B4 are seeded in MINDPRINT-PROCESS §5.
