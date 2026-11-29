# Summary — Tertius System Spec (Top Level)

**Source:** `material/Tertius — System Spec (Top Level).md` (Nov 29, 2026, @Andrew). Locators `Lnn` are line numbers in that file. Claim IDs refer to `knowledge/claims/system-spec.yaml`. This is the platform-spec exception: where craft canon and this spec disagree on a system or policy fact, the spec wins (MINDPRINT-PROCESS §2). Claims are `Author-Explicit` (operational authority), `unreviewed_extraction` until Gate G2; distiller inferences are marked Agent-Inferred.

## 1. What Tertius is

Tertius matches about 100 colleagues into coffee chats "so each one is personally rewarding and sparks thinking across disciplines" (L7). Nearly all intelligence goes into matching. The architecture is "a thin app around one mind" (L9): code stores state, sends notifications, does time arithmetic, and enforces "a handful of rules that must never break"; Tertius, a headless Claude agent, "makes every judgment call: who meets, when, how to introduce them, and when to wait" (L9; CLM-SPEC-001).

Tertius sees the whole room. At ~100 people the pool fits in one context window: "No embeddings, retrieval or matching algorithm" (L10; CLM-SPEC-002). There are no rounds and no fixed thresholds (L11): for each person Tertius weighs matching now against waiting, and tells people honestly where things stand (CLM-SPEC-003). The name is from *tertius iungens*, "the third who joins" (L12).

Two principles frame everything:
- **One handle and one gap** (L13; CLM-SPEC-004): real common ground to start, a meaningful difference in expertise to bridge, ideally offer meets ask.
- **Rank stays at the door** (L14; CLM-SPEC-007): people accept a time, not a person; who they meet is revealed in the intro after everyone confirms.

## 2. The participant's experience (L16-L30)

About 15 minutes of onboarding, then silence unless there is a match or something useful to say. Sign-in by SMS one-time code; phone number is identity and channel; roster-only (L20). An interview in the dashboard draws out current obsession, a 20-minute teachable topic, this quarter's ask, past lives and side interests, and a question they wish people asked (L21). Tertius drafts a structured profile and a bio in their voice; the person edits, approves, and marks each field *shareable in intros* or *matching only* (CLM-SPEC-009). Availability is a weekly grid of recurring windows with a plain explanation; no pool statistics are shown (L22). Proposal arrives as a one-line SMS with a link: Accept, Other times, Pass on this match; others not yet named (L25). On confirmation each person gets their own intro and calendar links (L26). After the chat, a one-tap follow-up: *Did anything spark?* and *Who else should either of you meet?* (L28). A second decline on the same match prompts a window update (L30; CLM-SPEC-012).

## 3. How a run works (L53-L90)

Each run is plain Claude API calls: snapshot in, validated JSON actions out; "There's no live tool-use loop, so every step is cheap, deterministic around the model, and replayable" (L55; CLM-SPEC-014). Triggers: profile completed, availability changed, accept or decline, match completed, self-scheduled wake-up, daily cron; debounced by Redis `SET NX` for 60 seconds (L57; CLM-SPEC-015).

**Two passes** (CLM-SPEC-016):
1. **Shortlist.** Input: snapshot. Output: candidate pairs/trios with draft reasoning, plus people to hold or nudge.
2. **Decide.** Code computes exact shared slots per candidate and fetches full profiles of shortlisted people; Tertius returns final actions.

**Snapshot order** (L64-L69; CLM-SPEC-017): changes since last run; people needing action sorted by wait and scarcity of availability; everyone else as ~150-token cards (ID, ask, obsession, teachable topic, tags, free windows through end of next week, availability breadth, match history); the notebook.

**Actions** (L71; CLM-SPEC-018): `propose_match`, `send_message`, `hold`, `note`, `wake_me`. That is the entire vocabulary.

**Hallucination controls** (L73-L78; CLM-SPEC-019): stable IDs never names; every rationale quotes a specific profile field and code checks it exists; times only from code-computed slots; schema validation before execution.

**Notebook** (L80; CLM-SPEC-020): reasoning between runs, size-capped and periodically summarized "so old reasoning doesn't harden into false certainty". Models: Sonnet for matching and intros, Haiku for light interview turns if needed, prompt caching, Batch API for non-urgent runs, AI Gateway, prompt version in Edge Config (L82-L90).

## 4. Matching judgment (L92-L116)

Who and when are weighed together, "never in separate stages" (L94). A good group has a handle (past field, hobby, value), a gap (mostly familiar with a dose of novelty; difference never maximized for its own sake), offer-meets-ask strongly preferred, and, for junior/senior pairs, an opener where the junior is the expert (L98-L101).

**Hard filters, enforced by code** (L103): different teams, all active and opted in, nobody over weekly limit. **Frequency** (L105): max two per week, ideally one; a second only when unusually strong or when it helps rescue a group. **Prior pairs** (L107): never again as a pair; good trio material; at most one prior pair in a trio.

**Trios** (L109-L112): by design (a bridge, not an odd-number absorber) or as rescue. In rescue, Tertius does not cancel when someone loses availability; it first tries to fold the stranded person into another group with a nearby slot; code checks shared slots and `domain.ts` rules; existing members are told and each gets a new intro (CLM-SPEC-027). Everyone in a trio must share a slot.

**Match now or wait** (L114): weigh best feasible match quality, time waited, likelihood someone better joins; least-availability people first; sooner wins among comparable options, and for rescue the slot nearest the original time: "a chat this week beats a slightly better one next month".

**Signals** (L116): feedback on spark, "who else" answers (strong suggestions), decline patterns, shrinking availability (possible overload; kind note, not another proposal).

## 5. Time and the proposal workflow (L118-L140)

All time arithmetic is in code; storage UTC; display local; one zone, `America/New_York` (L120-L124). Rules in local time plus dated exceptions are expanded for now through end of next week into UTC, cut into a **15-minute grid** (45-minute chat = three steps), minus booked/held slots; `check_slots(members[])` intersects (L125-L128; CLM-SPEC-035).

Each proposal is its own Vercel Workflow (CLM-SPEC-036): 2-3 slot options; code validates, soft-holds slots in Redis with expiry, notifies; hook per member; all accept the same slot → Postgres `SELECT … FOR UPDATE` booking, confirmation, intros. "Other time": next slot, max two tries, then update windows. Pass: everyone released, Tertius told. No response: nudge at 24h, expire at 48h, flag slow responder. Concurrency: one live proposal per person; holds re-checked at booking; windows changing after confirmation starts a reschedule (L140).

## 6. Intros, cafes, notifications (L142-L190)

Intros are written "as a consigliere introducing people at a dinner party: brief, specific, a little delightful" (L144). Two steps: a shared match brief (why, 2-3 openers, one deeper second-half question), then one personal note per recipient from their full profile, **only shareable fields** of others, and the brief; code assembles inputs (L146-L149). Notes live in the dashboard; SMS carries only a link (L151). Calendar: Google/Outlook deep links (cannot update; reschedule notices tell people to remove old event) and `.ics` with stable ID and rising sequence (L153-L159).

Meeting point: in-person coffee; group chooses from ~10 seed cafes within ~10 minutes of Herald Square [live-state: not canon] [vintage], shown in per-match random order; anyone can change until an hour before; default is first in group's order if nobody picked a day ahead, with one SMS (L161-L165). Notifications are send-only; one line plus signed expiring link; per-person rate limit; no inbound SMS (L186-L190).

## 7. Verified core (L216-L230)

`domain.ts`, pure TypeScript with LemmaScript contracts proven in CI, imported by UI, routes and workflows; every action passes through it. Seven invariants (L222-L228; CLM-SPEC-030): slot inside windows; ≤1 live proposal and ≤2 chats/week; no overlapping bookings; valid membership (2-3, active, different teams, prior-pair rules); legal state machine with unanimous same-slot acceptance; intro inputs shareable-only for non-recipients; notification count within limit. Proofs do not cover races (row locks, unique constraints, race tests), JS runtime/time-zone behavior (integration tests) or judgment quality (evals) (L230).

## 8. Privacy and operations

Two visibility levels; the person owns the profile; every edit is a new version; no calendar access; leave freely without reason; opting out removes from snapshots immediately; no admin UI; transcripts never shown anywhere; deletion removes profile, transcripts, intros and anonymizes feedback (L236-L242). Operations run through a bearer-token Diagnostics API (off unless `DIAG_ENABLED=true`; never returns transcripts) with endpoints for health, users, matches, reports, matching log, snapshot, runs, replay, slots and validate (L246-L261). Verification: proofs for `domain.ts`, evals for judgment, integration tests for time/persistence (L265-L274). UI: mobile-first, restrained vaporwave, 3D only on landing/waiting screens (L278-L286).

## 9. What an agent should carry away [Agent-Inferred synthesis of L11, L25, L73-L78, L99, L111, L114, L149, L151]

- The model proposes; code disposes (L38, L73-L78). Times, IDs and quotes must come from code or be code-verifiable; spec-stated.
- Privacy is structural: code filters intro inputs (L149). **[Agent-Inferred]** The model should also avoid hinting at matching-only fields.
- Sooner wins among comparable options and rescue precedes cancel (L112, L114; spec-stated). **[Agent-Inferred]** Honesty (L11) is preferred over forcing a weak match (L99, L111).
- Proposal SMS carries no identities (L25) and note bodies are never sent by SMS (L151); both spec-stated. Other notification types: **[Agent-Inferred]** same.
