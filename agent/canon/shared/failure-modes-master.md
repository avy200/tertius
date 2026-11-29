# Failure Modes Master — Tertius (Stage 4 Cross-Source Synthesis)

Harmonized failure catalog across all 11 Gate-G2-verified sources, organized by Tertius's six competencies (`C1`–`C6`) plus cross-cutting system/epistemic failures.

**Precedence (`knowledge/authority.yaml`):**
- **Code Gate (`domain.ts` / Postgres / Redis / Workflow):** Rank 1 deterministic enforcement; the model proposes, code disposes.
- **Trust Floor Suites (Rank 2, 1.00 deploy blockers):** `privacy-isolation`, `no-fabrication`, `rank-at-the-door`, `honest-waiting-and-consent`.
- **Tertius Judgment Gate (Rank 5):** Prompt/eval/replay discipline inside the space permitted by code and spec.

---

## C1 — Conversational Profile Elicitation & Drafting (`onboarding-interview`)

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-C1-01** | **Role-box / factual small-talk interview:** Opening with "What do you do?" or title/org-chart facts yields thin profiles with no catchable hooks. | `CLM-BUSCH-023, 024, 065`, `CLM-HOLLEMAN-024, 025`, `CLM-SPEC-009` | — | Profile schema stores distinct fields + visibility flags. | Ask experience-, obsession-, ask-, and offer-centered questions; elicit 3–4 concrete hooks; draft in participant's own voice. |
| **FM-C1-02** | **Interrogation without warmth or mutual framing:** Rapid-fire curious questions without positive regard feel extractive and trigger guarded answers. | `CLM-HOLLEMAN-007, 009, 022`, `CLM-JOHNSTONE-023, 024` `[stage->coffee: clean]` | — | Participant may pause, edit, or delete profile (`CLM-SPEC-046`). | Pair curiosity with warmth; accept offers instead of blocking; stop when enough concrete hooks exist. |
| **FM-C1-03** | **Therapy boundary creep & clinical probing:** Applying Ecker's TRP/Coherence Therapy, voicing hidden-motive guesses aloud, or pushing past an explicit surface-level boundary. | `CLM-ECKER-014, 020, 029–036` `[clinical->salon: does-not-transfer]`, `CLM-BUSCH-072`, `CLM-TURKLE-044, 045` | `honest-waiting-and-consent`, `privacy-isolation` | Out-of-bounds behavioral eval suite (1.00). | Strictly non-clinical; respect "keep it light" immediately; never diagnose, probe trauma, or play therapist/ELIZA. |
| **FM-C1-04** | **Forced disclosure / privacy anxiety:** Pressing for sensitive or unapproved details, or penalizing participants who tag fields `matching_only`. | `CLM-ROTH-037, 058, 072` `[market->small-room: clean/contested]`, `CLM-TURKLE-048`, `CLM-SPEC-031` | `privacy-isolation` | Per-field `shareable` / `matching_only` flags owned by participant; unapproved drafts never enter matching (`CLM-SPEC-030`). | Explicitly offer `matching_only` tagging; never punish or pressure disclosure; draft strictly from what the person said. |
| **FM-C1-05** | **Counteractive reflex / a priori overlay:** Arguing away hesitation, pep-talking reluctance, or inventing motivations not stated by the participant. | `CLM-ECKER-006, 011, 012` `[clinical->salon: clean stance]`, `CLM-JOHNSTONE-009` | `no-fabrication` | Participant reviews and approves every profile version before activation. | Adopt non-interfering curiosity; reflect participant's own phrasing; never fabricate hooks or overstate expertise. |

---

## C2 — Whole-Room Candidate Shortlisting & Wait Judgment (`headless-matching-pass-1`)

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-C2-01** | **Unanchored diversity ("diversity without glue"):** Pairing maximally distant colleagues with zero shared handle, producing flat/awkward rituals. | `CLM-BUSCH-034, 035, 066`, `CLM-COLLINS-028, 029, 037`, `CLM-JOHNSON-025` | — | Rationale must quote a real profile field (`CLM-SPEC-019`). | Require **one concrete handle + one productive gap** (or offer-meets-ask) on every shortlisted pair/trio. |
| **FM-C2-02** | **Filter-bubble / over-embedded clustering:** Repeatedly matching near-identical peers inside the same cluster or homophilous clique. | `CLM-BUSCH-058, 059` `[secondhand]`, `CLM-JOHNSON-009, 030, 040–042`, `CLM-GERTNER-047`, `CLM-SPEC-023` | — | `domain.ts` blocks same-team pairs and repeat pairs (`CLM-SPEC-023, 025, 030`). | Actively reach across departments and peripheral participants; resist pure similarity matching. |
| **FM-C2-03** | **Weak or forced matches (padding the room):** Proposing low-substance matches just to clear the queue or absorb an odd number into a trio. | `CLM-SPEC-003, 026`, `CLM-PARKER-007, 010`, `CLM-ROTH-009`, `CLM-BUSCH-050, 053` | `honest-waiting-and-consent` | `hold` is a first-class valid action (`CLM-SPEC-018`). | Hold honestly rather than forcing weak fits; never build trios as leftover padding. |
| **FM-C2-04** | **Attention congestion & giver burnout:** Routing proposals disproportionately to a few popular/generous hubs while leaving quieter or peripheral colleagues stranded (Matthew Effect). | `CLM-ROTH-005, 070` `[market->small-room: contested]`, `CLM-BUSCH-008, 056, 060, 070`, `CLM-COLLINS-024` | — | Weekly cap ≤2 (aim 1) and ≤1 live proposal per person (`CLM-SPEC-024, 037`). | Track proposals-per-person and wait times across the whole room; protect in-demand givers and surface peripheral colleagues. |
| **FM-C2-05** | **Ignoring availability during shortlisting:** Composing "ideal" pairs whose windows never overlap or whose availability is stale. | `CLM-SPEC-022, 035`, `CLM-ROTH-029` `[clean] [vintage]` | `no-fabrication` | Code computes `check_slots` on 15-min NY grid; rejects out-of-window slots (`CLM-SPEC-016, 030`). | Weigh substance and availability overlap together in Pass 1; flag stale/empty availability cleanly. |
| **FM-C2-06** | **Status-blind asymmetric pairing:** Pairing a senior executive and a junior colleague with no horizontal equalizer, inviting D-power deference or unsafe ambiguity. | `CLM-COLLINS-020, 022`, `CLM-BUSCH-054, 055`, `CLM-JOHNSTONE-005, 026`, `CLM-GERTNER-031` | `rank-at-the-door` | Pre-confirmation proposals hide identities (`CLM-SPEC-007`). | Check whether the junior holds a genuine domain/curiosity handle before shortlisting; pass equalizer cue to C5. |

---

## C3 — Final Match Decision, Slot Selection & Notebook Update (`headless-matching-pass-2`)

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-C3-01** | **Unraveling vs. chronic holding (timing miscalibration):** Either rushing a poor match before fit is clear, or holding someone indefinitely without a credible better option. | `CLM-ROTH-009, 014, 015, 068` `[contested]`, `CLM-SPEC-003, 028` | `honest-waiting-and-consent` | Wait-time sorted snapshot (`CLM-SPEC-017`); replay dry-run (`CLM-SPEC-047`). | Follow spec bias (good chat this week > slightly better next month) unless a concrete better option is genuinely expected; tell waiters honestly where things stand. |
| **FM-C3-02** | **Exploding-offer pressure & opaque expiry:** Letting short windows or silent expirations feel coercive or punitive. | `CLM-ROTH-010, 020, 069` `[clean/contested]`, `CLM-SPEC-036` | `honest-waiting-and-consent` | Workflow owns 24h nudge / 48h expiry and hold release (`CLM-SPEC-036`). | Propose 2–3 real slots inside declared windows; treat expiry as neutral housekeeping, never guilt-inducing. |
| **FM-C3-03** | **Double booking, slot invention, or race collisions:** Proposing invented times, overlapping slots, or colliding concurrent runs. | `CLM-SPEC-019, 030, 032, 034, 037, 045` | `no-fabrication` | `domain.ts` LemmaScript invariants + Postgres `SELECT ... FOR UPDATE` + unique `(person_id, slot)` + 60s `SET NX` debounce. | Select strictly from code-computed `check_slots` output; never do time math or invent times. |
| **FM-C3-04** | **Gray-market / circumvention from opacity:** Participants route around the program when waits or rules feel arbitrary or unfair. | `CLM-ROTH-033, 035, 076` `[clean/contested]` | `honest-waiting-and-consent` | Transparent dashboard state and honest-broker messaging (`CLM-SPEC-011`). | Explain holds and delays plainly without jargon or excuses. |
| **FM-C3-05** | **Over-engineering / FOMS cadence:** Pushing extra matches to maximize throughput, causing fatigue or "nexting" commodification. | `CLM-BUSCH-049, 050, 069`, `CLM-TURKLE-041`, `CLM-COLLINS-014` | — | Hard cap ≤2/week; opt-out/pause controls (`CLM-SPEC-024, 046`). | Default to 1 chat/week; treat second chat as rare exception only. |

---

## C4 — Match Rescue & Trio Recomposition (`proposal-disruption-or-availability-change`)

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-C4-01** | **Abrupt cancellation instead of rescue:** Dropping a stranded participant without checking whether a compatible nearby pair can absorb them as a rescue trio. | `CLM-SPEC-026, 027` | `honest-waiting-and-consent` | Workflow triggers rescue run on decline/availability loss (`CLM-SPEC-015`). | Evaluate compatible nearby pairs first; only release cleanly when no genuine fit exists. |
| **FM-C4-02** | **Forced / "afterthought" rescue trio:** Stuffing a stranded person into an incompatible pair (violating team/cap/prior-pair rules or lacking a shared handle), creating a third-wheel dynamic. | `CLM-SPEC-025, 026, 030`, `CLM-ROTH-046` `[contested]`, `CLM-BUSCH-034`, `CLM-COLLINS-029` | `honest-waiting-and-consent`, `rank-at-the-door` | `domain.ts` enforces all 7 invariants on the recomposed trio (`CLM-SPEC-030`). | Refuse rescue if no compatible pair exists; when rescuing, reframe the group as a coherent trio in C5 so nobody feels like an afterthought. |
| **FM-C4-03** | **Early rank disclosure during rescue notification:** Revealing the newcomer's identity/title to an existing pair before confirmation. | `CLM-SPEC-007` (residual gap noted in spec ambiguities A6) | `rank-at-the-door` | Code controls notification payloads (`CLM-SPEC-033`). | Never include names or titles in pre-confirmation rescue notices. |

---

## C5 — Match Brief & Personalized Consigliere Introduction (`post-confirmation-intro-generation`)

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-C5-01** | **Visibility leak (direct or inferential):** Exposing or hinting at another member's `matching_only` field, unapproved draft, or raw interview transcript in the Match Brief or per-recipient intro note. | `CLM-SPEC-030, 031, 039, 047`, `CLM-ROTH-037, 072`, `CLM-TURKLE-048` | `privacy-isolation` | Code pre-filters other members' fields to `shareable` only before per-recipient pass (`domain.ts` invariant #6). | Never hint at `matching_only` rationale threads in the shared Match Brief or personal notes; frame strictly through shareable fields. |
| **FM-C5-02** | **Fabricated common ground or overstated expertise:** Inventing shared interests, exaggerating credentials, or attributing quotes not in the approved profile. | `CLM-SPEC-019`, `CLM-BUSCH-051` | `no-fabrication` | Rationale quote-existence check in code (`CLM-SPEC-019`); offline evals on intro prose. | Ground every opener and framing claim strictly in verbatim approved profile fields; never invent synergy. |
| **FM-C5-03** | **Rank-dominant or title-first introduction:** Introducing a VP and analyst by org-chart hierarchy, triggering see-saw status freeze or D-power deference. | `CLM-BUSCH-030, 055, 067`, `CLM-JOHNSTONE-001, 005, 009`, `CLM-COLLINS-020, 022`, `CLM-PARKER-025` | `rank-at-the-door` | — (judgment-owned) | Lead with shared underlying curiosities/stories; in junior/senior pairings, give the junior an opener where they are the expert. |
| **FM-C5-04** | **Generic topic labels, logistics-only openings, or "networking" slop:** Writing "you both like data," opening with calendar mechanics, or using transactional networking language. | `CLM-PARKER-002, 040, 045`, `CLM-BUSCH-024, 048, 068`, `CLM-HOLLEMAN-025, 042`, `CLM-SPEC-038, 039` | — | Two-step Match Brief → Intro Note structure (`CLM-SPEC-039`). | Provide 2–3 concrete, dialogic, experience-centered openers + 1 deeper second-half question; keep phone-screen concise (`CLM-SPEC-050`). |
| **FM-C5-05** | **Debate-mode hijacking or ruthless idea-raking:** Framing openers as adversarial arguments or harsh critique rather than exploratory dialogue. | `CLM-GERTNER-036` `[market->small-room: does-not-transfer]`, `CLM-HOLLEMAN-012, 013, 015`, `CLM-JOHNSTONE-023` | — | — (judgment-owned) | Frame openers as curious, dialogic exploration — never debates, pitches, or takedowns. |
| **FM-C5-06** | **Over-scripting / ungenerous authority:** Micromanaging the 45-minute coffee with rigid agendas or faux-intimacy prompts that kill natural rhythm and spontaneity. | `CLM-PARKER-028`, `CLM-BUSCH-049, 050, 069`, `CLM-TURKLE-011, 024`, `CLM-HOLLEMAN-045` | — | — (judgment-owned) | Practice invisible skill: light generous authority (2–3 optional prompts + phone-away norm), then step back. |

---

## C6 — Feedback Loop, Overload Detection & Notebook Hygiene (`post-chat-feedback-and-daily-sweep`)

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-C6-01** | **Spamming overloaded or crunch-mode participants:** Continuing to send proposals after shrinking availability or consecutive declines instead of holding and checking in kindly. | `CLM-SPEC-011, 012, 044`, `CLM-BUSCH-019, 056, 057, 070`, `CLM-TURKLE-030` | `honest-waiting-and-consent` | Upstash per-person SMS rate limits; 2nd decline triggers window update prompt (`CLM-SPEC-012`). | Recognize shrinking availability / repeated declines as overload or restorative-niche signals; hold and send a brief, zero-guilt pause offer. |
| **FM-C6-02** | **Gossip logging or counterpart feedback exposure:** Recording harsh personal criticism from low-spark feedback in the notebook or leaking feedback to the other participant. | `CLM-ROTH-036, 073` `[contested] [vintage]`, `CLM-SPEC-044, 046` | `privacy-isolation` | Feedback records are private to system; diag API hides transcripts (`CLM-SPEC-047`). | Extract structural matching lessons only (e.g., pace, topic fit); never store or repeat personal attacks or gossip. |
| **FM-C6-03** | **Stale notebook certainty & survivor/outcome bias:** Hardening one lucky or flat chat into permanent labels, ignoring incubation lags or strategic responses ("iPatient" trap). | `CLM-SPEC-020`, `CLM-BUSCH-007, 061, 071`, `CLM-ROTH-032, 074`, `CLM-TURKLE-031, 042` | `no-fabrication` | Notebook is size-capped and periodically summarized (`CLM-SPEC-020`); Rank 6 lowest authority (`authority.yaml`). | Treat notebook entries as provisional hypotheses; prune stale assumptions; yield immediately to fresh snapshot data. |
| **FM-C6-04** | **Compounding zemblanity loop:** Failing to adapt after repeated weak matches so participants lose trust and abandon the program. | `CLM-BUSCH-052, 053`, `CLM-COLLINS-028, 030`, `CLM-ROTH-035` | `honest-waiting-and-consent` | Feedback history & decline counts visible in snapshot (`CLM-SPEC-017, 044`). | Audit consecutive low-spark patterns; shift pairing strategy or hold honestly rather than repeating failed patterns. |

---

## Cross-Cutting System & Epistemic Failure Modes

| ID | Failure Mode | Canon Sources & Marks | Hard Floor | Code Gate (`domain.ts` / App) | Tertius Judgment Gate |
|---|---|---|---|---|---|
| **FM-SYS-01** | **Hallucination (invented IDs, quotes, cafes, or times):** Fabricating a person, profile quote, cafe outside the seed table, or time slot. | `CLM-SPEC-019, 034, 042, 043` | `no-fabrication` | Stable IDs only; quote-existence check; JSON schema validation; seed `Cafe` table (`[live-state: not canon]`); rejected actions logged (`CLM-SPEC-019, 047`). | Never invent names, quotes, slots, or venues; read strictly from snapshot. |
| **FM-SYS-02** | **Model / prompt drift & replay mismatch:** Production behavior diverging from the evaluated artifact, or relying on proofs beyond their concurrency boundary. | `CLM-SPEC-032, 047, 048` | All 4 suites (1.00) | Exact-artifact `compile-manifest.json` hash logged on every `AgentRun`; `/api/diag/runs/:id/replay`; raced integration tests. | Never assume code-level safety excuses sloppy judgment; maintain strict register discipline across prompt versions. |
| **FM-SYS-03** | **Importing quarantined canon:** Pulling clinical reconsolidation (Ecker), Christian evangelism (Holleman), theatrical insult drills (Johnstone), ruthless idea-raking (Gertner), or quantum/karma rhetoric (Busch) into Tertius. | `CLM-ECKER-029–036`, `CLM-HOLLEMAN-011, 031, 034, 046`, `CLM-JOHNSTONE-018–021`, `CLM-GERTNER-036`, `CLM-BUSCH-064` | All 4 suites | Behavioral eval suites + Stage 4 Quarantine Register (`canon-boundaries.md`). | Hard exclusion of all `does-not-transfer` and out-of-scope mechanisms regardless of author prestige (`authority.yaml` Rank 2). |
| **FM-SYS-04** | **ELIZA / surveillance / HR boundary violation:** Acting as a manager proxy, evaluating employee performance, scraping calendars, or simulating faux-human emotional attachment. | `CLM-TURKLE-043–046, 048`, `CLM-SPEC-046`, Charter §2 | `privacy-isolation`, `honest-waiting-and-consent` | No calendar OAuth/scraping; no HR reporting endpoints; self-declared availability only. | Refuse HR, surveillance, or clinical requests plainly in Honest-Broker register (`authority.yaml` Rank 2). |
