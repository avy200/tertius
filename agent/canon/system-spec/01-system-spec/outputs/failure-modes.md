# Failure Modes — Tertius System Spec

Each item: what fails, spec mitigation (with locator), residual risk, and the **4-axis classification** from Mindprinting v2 (canon relation · evidence mode · verification · operational confidence/standing). Hard-floor suites touched are named (`privacy-isolation`, `no-fabrication`, `rank-at-the-door`, `honest-waiting-and-consent`). Transfer marks: all items are native to this platform spec, so `[market->small-room]` etc. do not apply. Failure modes that the spec names explicitly are `Author-Explicit`; others are `Agent-Inferred` (derived from spec text) and marked.

Axis shorthand: **CR** canon relation · **EM** evidence mode · **V** verification · **OC** operational confidence/standing.

---

## F1. Hallucination: invented names, quotes, times
- **Failure:** the model fabricates a person, a profile quote, or a slot.
- **Mitigation:** stable IDs only; rationale must quote a profile field and code checks it exists; times only from code-computed slots; JSON schema validation (L74-L78). Rejected actions are logged with the rule that failed (L258). Replay for dry-run (L259).
- **Residual:** a quote can be real but misleading (cherry-picked). Quote existence is checked, not relevance. **[Agent-Inferred]**. Intro prose is not quote-checked by the spec.
- **Floor:** `no-fabrication`.
- **4-axis:** CR Author-Explicit (mitigation), Agent-Inferred (residual) · EM Spec/standard · V unreviewed_extraction · OC high / proposed. Claim: CLM-SPEC-019.

## F2. Visibility leak: matching-only field reaches another person
- **Failure:** a note to A reveals B's matching-only field.
- **Mitigation:** two-step intro generation; "Code assembles these inputs, so one person's matching-only fields can never appear in another person's note" (L149); invariant 6 (L227); diag API never returns transcripts (L246).
- **Residual:** inputs are filtered, but the model can still infer or hint at a private fact from the match brief or the rationale (the brief is an input to every note, L149, and rationales are stored on Match, L203). Whether the brief/rationale are filtered is unstated. Also: diag `users/:id` returns "profile … fields" (L252). **[Agent-Inferred]**; see ambiguities A10-A12.
- **Floor:** `privacy-isolation`.
- **4-axis:** CR Author-Explicit + Agent-Inferred residual · EM Spec/standard · V unreviewed_extraction · OC high on the code guarantee, medium on hint-leakage. Claims: CLM-SPEC-030, -039.

## F3. Rank revealed early
- **Failure:** other members' identities leak before confirmation, so people accept or decline on person/status.
- **Mitigation:** "People accept a time, not a person" (L14); proposal notice does not name them (L25); identities appear in the intro after confirmation (L26).
- **Residual:** a rescue adds a person to an existing group (L112); existing members are "told a third person is joining" — whether they are told who before consent is unspecified (A6). **[Agent-Inferred]**
- **Floor:** `rank-at-the-door`.
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC high/proposed. Claim: CLM-SPEC-007.

## F4. Double booking and overlapping slots
- **Failure:** a person lands in two overlapping chats.
- **Mitigation:** Booking "Unique per person and slot, so double-booking is impossible" (L205); invariant 3 (L224); one live proposal per person (L140); holds re-checked at booking (L140); `SELECT … FOR UPDATE` (L135).
- **Residual:** uniqueness on slot alone doesn't cover overlap under a 15-minute grid (A8); overlap is covered by invariant 3 but proofs exclude concurrency (L230). Handled by row locks + raced integration tests (L230, L272).
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC high; residual medium. Claims: CLM-SPEC-030, -036, -045.

## F5. Race conditions
- **Failure:** concurrent accepts/bookings, simultaneous runs, expiring holds.
- **Mitigation:** debounce `SET NX` 60s (L57); Postgres row locks and unique constraints, WebSocket `Pool` driver "for anything that locks" (L43), "integration tests that deliberately race requests" (L230, L272).
- **Residual:** behavior of events during an in-flight run unspecified (A9). Soft holds are Redis (rebuildable, expiring; L133, L214).
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC medium. Claims: CLM-SPEC-015, -032, -036.

## F6. Weak or forced matches
- **Failure:** Tertius pairs people without a real handle, or uses a trio to absorb an odd number, or maximizes difference.
- **Mitigation:** judgment-first design with hold/nudge as first-class output (L61, L71); "difference is never maximized for its own sake" (L99); trio "not just a way to absorb an odd number" (L111); "Match now or wait" (L114).
- **Counter-pressure:** "Sooner always wins" (L114) can push toward weaker-but-earlier matches; "comparable options" is the only guard. Quality of judgment is covered by evals only (L230, L273). Tension with waiting for a thicker market is Stage-4 material.
- **Floor:** `honest-waiting-and-consent`, `no-fabrication`.
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC medium (judgment-dependent). Claims: CLM-SPEC-005, -026, -028.

## F7. Overload and over-messaging
- **Failure:** shrinking availability, repeated declines or too many texts make a person disengage.
- **Mitigation:** "shrinking availability … should get a kind note rather than another proposal" (L116); per-person rate limit "however busy Tertius is" (L190); invariant 7 (L228); second decline prompts window update (L30); "other time" max two tries (L136); two-per-week cap (L105).
- **Residual:** the nudge at 24h plus expiry flag at 48h (L138) could read as pressure; "flagged as slow to respond" is a label with unspecified consequence — risk of hardening into a persistent label, which the notebook cap tries to prevent (L80). **[Agent-Inferred]**
- **Floor:** `honest-waiting-and-consent`.
- **4-axis:** CR Author-Explicit + Agent-Inferred · EM Spec/standard · V unreviewed_extraction · OC medium-high. Claims: CLM-SPEC-012, -033, -044.

## F8. Stale notebook certainty
- **Failure:** old reasoning (e.g. the spec's own example: "nobody in the room can help yet", L80) hardens into false certainty.
- **Mitigation:** cap and periodic summarization (L80).
- **Residual:** the summarization cadence and what is retained are unspecified.
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC medium. Claim: CLM-SPEC-020.

## F9. Rescue misfires
- **Failure:** folding a stranded person into a group produces a forced trio, a repeated prior pair, a same-team pair, or no shared slot; confirmed members are surprised.
- **Mitigation:** code checks shared slots and `domain.ts` rules (L112); invariant 4 (L225); at most one prior pair (L107).
- **Residual:** no spec path when no group fits (Agent-Inferred: release and tell honestly); consent of existing members (A6).
- **Floor:** `rank-at-the-door`, `no-fabrication`.
- **4-axis:** CR Author-Explicit + Agent-Inferred · EM Spec/standard · V unreviewed_extraction · OC medium. Claims: CLM-SPEC-026, -027, -037.

## F10. Time and calendar errors
- **Failure:** DST mistakes, wrong time zone, calendar event drift after reschedule or cafe change.
- **Mitigation:** time in code (L120), UTC storage, DST handled by expansion (L126), integration tests for DST (L272); `.ics` sequence bumps (L157, L164); Google/Outlook can't update, so notices say remove old event (L159).
- **Residual:** per-person `tz` vs. single zone (A3); week definition (A2). A person who forgets to remove the old event may attend the wrong time. **[Agent-Inferred]**
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC high. Claims: CLM-SPEC-034, -035, -041.

## F11. Stale cafe data
- **Failure:** a listed cafe is closed or lacks seating.
- **Mitigation:** "Check that each is open and has seating before launch; some listings may be out of date" (L167); `active` flag on Cafe (L212).
- **Residual:** no ongoing re-verification process specified. `[vintage]`.
- **4-axis:** CR Author-Explicit · EM Spec/standard (sourced from Foursquare/Time Out lists, L182; secondary) · V unreviewed_extraction · OC medium. Claim: CLM-SPEC-043.

## F12. Operator-access exposure
- **Failure:** diagnostic endpoints used to read private data or run without authorization.
- **Mitigation:** off unless `DIAG_ENABLED=true`, bearer token on every call, no transcripts (L246).
- **Residual:** users/:id exposes profile fields and recent texts (L252); no audit of operator access is specified. **[Agent-Inferred]**
- **Floor:** `privacy-isolation`.
- **4-axis:** CR Author-Explicit + Agent-Inferred · EM Spec/standard · V unreviewed_extraction · OC medium. Claims: CLM-SPEC-046, -047.

## F13. Model/prompt drift
- **Failure:** a prompt or model change silently changes decisions.
- **Mitigation:** prompt version in Edge Config (L90, L250); evals "Before each prompt or model change" (L273); replay as dry run (L259); AgentRun logs prompt version (L208).
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC medium-high. Claims: CLM-SPEC-021, -047, -048.

## F14. Proof boundary mistaken for total safety
- **Failure:** treating `domain.ts` proofs as covering races, runtime behavior or judgment.
- **Mitigation:** the spec states "What proofs don't cover" (L230).
- **4-axis:** CR Author-Explicit · EM Spec/standard · V unreviewed_extraction · OC high. Claim: CLM-SPEC-032.
