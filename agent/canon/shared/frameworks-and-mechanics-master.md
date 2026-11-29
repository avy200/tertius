# Frameworks and Mechanics Master — Tertius (Stage 4 Cross-Source Synthesis)

**Authority & Precedence:** Governed by `mindprints/tertius/knowledge/authority.yaml`. Where craft canon and the Tertius System Spec disagree on a **system or policy fact**, the spec wins (Rank 3 > Rank 5); deterministic `domain.ts` / Postgres invariants (Rank 1) and the 4 Trust Floor suites (Rank 2) override everything.

**Transfer Marks Preserved (govern USE, not confidence):**
- `[market->small-room: clean|contested|does-not-transfer]` — Roth, Gertner (and by analogy Johnson) into a ~100-person voluntary room.
- `[event->chat: clean|contested|does-not-transfer]` — candidate mark flagged at Gate G2 for Parker (event-scale gathering craft → 45-min dyad/trio coffee chat).
- `[stage->coffee: clean|contested|does-not-transfer]` — Johnstone (theatrical improv → ordinary peer coffee chat).
- `[clinical->salon: clean|contested|does-not-transfer]` — Ecker (psychotherapy → non-clinical workplace salon; `does-not-transfer` items are strictly forbidden).
- `[secondhand]` — third-party study relayed by an author without primary inspection.
- `[vintage]` — era-contingent platform/workplace condition.

**Disagreement Preservation Law:** Genuine cross-source and `Author-Contested` tensions are NEVER flattened here; they are flagged inline and cross-referenced to `canon-boundaries.md`.

---

## 1. Whole-Room Matching & Timing

### 1.1 Whole-Room Curation Over Algorithmic Clearinghouses
- **Operational architecture (Spec wins):** Tertius reads the entire ~100-person pool in one context window ("as a salonnière knows every guest") with no embeddings, retrieval, or automated matching algorithm (`CLM-SPEC-002`). Code enforces hard invariants (`domain.ts` + Postgres) while Tertius makes every judgment call via a 2-pass loop: **Pass 1 (Shortlist)** proposes candidate groups + draft rationales; code runs `check_slots` on the 15-min `America/New_York` grid; **Pass 2 (Decide)** chooses final matches, slots, messages, holds, and notebook updates (`CLM-SPEC-001, 013, 016, 022, 030, 034, 035`).
- **Two-sided personal matching (`[market->small-room: clean]`):** A coffee-chat room is a price-free matching market where both sides must choose and be chosen (`CLM-ROTH-001, 002`) and people are not interchangeable commodities (`CLM-ROTH-062`; commodity standardization `[market->small-room: does-not-transfer]`, `CLM-ROTH-061`).
- **Diagnostic stability, not formal clearinghouses (`[market->small-room: contested]` / `does-not-transfer`):** Roth's deferred-acceptance algorithm and Gale-Shapley proofs require complete submitted rank lists and do not transfer (`CLM-ROTH-043, 044` `[does-not-transfer]`). Only the **diagnostic question** transfers (`CLM-ROTH-040, 075` `[contested]`): *are two people who would clearly benefit from meeting being kept apart by timing, opacity, or bad process?*
- **Who and when are weighed together:** Never shortlist people independently of availability (`CLM-SPEC-022`); stale availability creates false leads (`CLM-ROTH-029` `[clean] [vintage]`).

### 1.2 Thickness, Congestion, and Timing Trade-Offs
- **Thickness & attention congestion (`[market->small-room: contested]`):** A ~100-person pool is thin by construction (`CLM-ROTH-003`), so thickness is governed by **availability overlap and active mix** rather than raw headcount. Congestion appears not as massive volume, but as open proposals blocking counterparts (`CLM-ROTH-025, 026` `[clean]`) and proposals/requests clustering on a few in-demand "givers" (`CLM-ROTH-005, 070`, `CLM-BUSCH-056, 070`).
- **One live proposal & portfolio thinking:** Code enforces ≤1 live proposal per person and ≤2 chats/week (aiming for 1; `CLM-SPEC-024, 037`). Under scarcity, Tertius evaluates the room as a **portfolio**, weighing fit against the probability a match will actually confirm (`CLM-ROTH-056` `[contested]`).
- **Preserved Tension → `canon-boundaries.md` (Match sooner vs. wait for thicker market):** Roth shows early commitments precede information (`CLM-ROTH-009` `[clean]`) and waiting is rational when a thicker market is credibly coming (`CLM-ROTH-014, 015, 068` `[contested]`). The System Spec holds a policy bias that a good chat this week beats a slightly better one next month, weighing quality, wait time, and likelihood of a better option arriving (`CLM-SPEC-003, 028`). **On policy, spec wins**; Roth supplies the check that holding someone requires an honest, articulable reason (`CLM-ROTH-068, 076`).
- **Preserved Tension → `canon-boundaries.md` (24h/48h expiry vs. exploding offers):** Roth defines an exploding offer by forcing a response before alternatives are known (`CLM-ROTH-020` `[clean]`, `CLM-ROTH-010, 069` `[contested]`). Spec L138 sets a 24h nudge and 48h expiry that releases holds and flags slow response (`CLM-SPEC-036`).

### 1.3 Safety, Privacy, and Non-Coercive Participation
- **Safe honest revelation (`[market->small-room: clean]`):** Markets fail when revealing true preferences or limits is costly (`CLM-ROTH-006, 007, 030, 058` `[clean]`, `CLM-ROTH-072` `[contested]`). Forced disclosure kills participation (`CLM-ROTH-037` `[clean]`), and privacy is a precondition for candid talk (`CLM-TURKLE-048`).
- **People accept a time, not a person (Spec + Trust Floor):** Identities stay hidden until all members confirm the slot (`CLM-SPEC-007`), blocking rank-based cherry-picking and visible-rank gaming (`CLM-ROTH-034` `[contested]`).
- **No infinite-choice "nexting":** Curated proposals avoid friction-free infinite-choice swiping that commodifies people (`CLM-TURKLE-041`), while honoring voluntary consent and limits of central planning (`CLM-ROTH-047` `[contested]`, `CLM-SPEC-046`).

---

## 2. Serendipity & Adjacent Possible

### 2.1 Adjacent Possible, Liquid Networks, and Slow Hunches
- **Adjacent possible & recombination:** New ideas are recombinations (bricolage) of available parts at the first-order boundary of what exists (`CLM-JOHNSON-001, 002, 003`; `CLM-BUSCH-013`). Environments expand the adjacent possible by exposing minds to diverse spare parts (`CLM-JOHNSON-006, 007`).
- **Liquid networks (`[market->small-room: contested]`):** Creative systems sit between rigid order (solid — silos, closed doors) and pure chaos (gas — unanchored randomness; `CLM-JOHNSON-008, 009, 013`). Bell Labs' Murray Hill corridors and mixed-discipline teams operationalized liquid exchange (`CLM-GERTNER-001, 002, 019, 020` `[market->small-room: contested]`), while its ~15,000-person critical mass and AT&T monopoly do not transfer (`CLM-GERTNER-038–043` `[does-not-transfer]`, `CLM-JOHNSON-046, 047` `[does-not-transfer]`).
- **Slow hunches & exaptation:** Most breakthroughs begin as partial, unformed "slow hunches" that need another mind's missing piece (`CLM-JOHNSON-014, 015, 018`) or **exaptation** — borrowing an idea optimized for one domain into another (`CLM-JOHNSON-038, 039, 040`). Weak ties bridging separate clusters outperform homogeneous echo chambers (`CLM-JOHNSON-041, 042` `[secondhand]`; `CLM-BUSCH-033, 059` `[secondhand]`).

### 2.2 Smart Luck, Hooks, and Diversity-Plus-Glue
- **Four-stage serendipity process:** Busch frames serendipity ("smart luck") as **trigger → bisociation (connecting dots) → sagacity → tenacity**, often separated by an **incubation lag** (`CLM-BUSCH-001, 005, 007, 020`). Serendipitous outcomes cannot be programmed (`CLM-BUSCH-051`); over-engineering or striving too hard (**optimizer dilemma / FOMS**) backfires (`CLM-BUSCH-049, 050, 069`). *(Note Busch's own caveat: serendipity research is embryonic with few causal claims, `CLM-BUSCH-063`.)*
- **Multi-hook catchability:** Casting 3–4 distinct hooks (passion, current obsession, work ask, non-work curiosity) expands the **serendipity field** so counterparts can spot connections we cannot see (`CLM-BUSCH-006, 022, 023, 065`).
- **Diversity plus glue (One Handle, One Gap):** Diversity alone fails without a common denominator ("glue") that builds trust and incentive to share (`CLM-BUSCH-034, 035, 066`); conversely, rigid personalization creates filter bubbles (`CLM-BUSCH-058`, `CLM-JOHNSON-029, 030` `Author-Contested`). Tertius's **one handle + one gap** (and offer-meets-ask) synthesizes cross-team distance (`CLM-SPEC-023`) with a concrete shared bridge.
- **Catalysts & proxy trust:** Active connectors ("multipliers" — Busch `CLM-BUSCH-032, 036`; Bell Labs' Kelly, Darrow, Pierce, Baker — `CLM-GERTNER-010, 012, 016, 017`) transfer **proxy trust** across weak ties, turning passive proximity into real conversation.
- **Preserved Tension → `canon-boundaries.md` (Matching optimization vs. engineered serendipity):** Roth optimizes around stated preferences (`CLM-ROTH-030`) while Johnson/Busch prize unplanned hooks, productive error (`CLM-JOHNSON-033, 034`), and non-linear exploration (`CLM-BUSCH-014, 017`). Busch's praise of randomized coffee trials (`CLM-BUSCH-038`) also sits in tension with Tertius's curated whole-room spec (`CLM-SPEC-002`).

---

## 3. Gathering, Ritual & Emotional Energy

### 3.1 Interaction Rituals & Emotional Energy (Collins)
- **Four initiating ingredients:** Successful interaction rituals (IRs) require (1) **bodily co-presence**, (2) **barrier to outsiders**, (3) **mutual focus of attention**, and (4) **shared mood** — scaling explicitly down to dyads and coffee ingestion rituals (`CLM-COLLINS-002, 003, 007, 034`). Mutual focus is the decisive bottleneck (`CLM-COLLINS-005`), and in a dyad neither partner can free-ride (`CLM-COLLINS-008`).
- **Four outcomes & EE tropism:** Successful IRs generate solidarity, **emotional energy (EE)** (confidence, enthusiasm, initiative), shared membership symbols, and standards of morality (`CLM-COLLINS-004, 009, 010`). People gravitate toward encounters that replenish EE (`CLM-COLLINS-013`) and drain in flat or asymmetrical rituals (`CLM-COLLINS-011, 028`). Even good IRs saturate naturally (`CLM-COLLINS-014`), supporting finite 45-minute coffee windows.
- **Interaction markets & micro-rhythm:** Shared membership symbols lower the barrier to mutual focus (`CLM-COLLINS-037`), while split-second turn-taking rhythm drives entrainment (`CLM-COLLINS-027, 031` `[secondhand]`). Two high-EE speakers can clash if neither yields the floor (`CLM-COLLINS-019`).
- **Bodily co-presence & device-free focus:** Both Collins (`CLM-COLLINS-042–045` — explicitly theoretical) and Turkle (`CLM-TURKLE-001, 003, 006, 033, 034` `[secondhand] [vintage]`) converge on in-person, phone-away coffee chats (`CLM-SPEC-042`): even a silent phone on the table shifts talk toward the trivial (`CLM-TURKLE-003`, `CLM-HOLLEMAN-018` `[secondhand]`).
- **Preserved Tension → `canon-boundaries.md` (SMS priming vs. bodily co-presence):** Tertius uses SMS + mobile web links to prime and coordinate (`CLM-SPEC-008, 033, 040`), whereas Collins/Turkle treat digital text as low-solidarity (`CLM-COLLINS-044`, `CLM-TURKLE-010`). Resolved operationally via Turkle's **"technology that releases"** principle (`CLM-TURKLE-039, 040`): digital coordination exists solely to get two humans to an in-person, phone-away table and then disappear.

### 3.2 Purposeful Gathering, Generous Authority, and Priming (Parker)
- **Specific, disputable purpose (`[event->chat: contested]`):** Category ("coffee chat") is not purpose (`CLM-PARKER-002`); specificity sharpens selection and framing (`CLM-PARKER-003–005, 009`).
- **Preserved Tension → `canon-boundaries.md` (Purposeful narrowing vs. open company-wide inclusion):** Parker argues for closing doors and excluding pleasant-but-irrelevant "Bobs" (`CLM-PARKER-010–012`), whereas Tertius is a voluntary company-wide program where everyone opted in (`CLM-SPEC-023, 046`). Stage 4 preserves this tension: Tertius never excludes people from the *program*, but uses specificity to curate *which pair/trio meets this week*.
- **Generous authority & rejecting the chill fallacy (`[event->chat: clean]`):** Leaving guests totally unguided ("chill") abdicates to the loudest or highest-status person (`CLM-PARKER-021, 027`). Generous authority uses light, selfless structure to **protect, equalize, and connect** (`CLM-PARKER-022–026`), without tipping into ungenerous over-control (`CLM-PARKER-028`).
- **Priming, openings, and pop-up rules (`[event->chat: clean]`):** A gathering starts when the invitation arrives (`CLM-PARKER-034, 035`); never open with logistics (`CLM-PARKER-040`); explicit, playful temporary **pop-up rules** counterbalance stale office etiquette (`CLM-PARKER-030–033`). Ask for concrete **stories** rather than opinions or credentials (`CLM-PARKER-045, 046`).

---

## 4. Conversation, Status & Tacit Schemas

### 4.1 Status Transactions & Offers/Blocks (Johnstone + Collins + Gertner)
- **Played status vs. social rank (`[stage->coffee: clean]`):** Status is something people *do* continuously in micro-interaction, distinct from org-chart rank (`CLM-JOHNSTONE-001, 002, 004`). People have a habitual defensive status (`CLM-JOHNSTONE-015`) and often misread which status they are playing (`CLM-JOHNSTONE-008`).
- **See-saw principle & peer equalization (`[stage->coffee: clean]`):** One person's status rise feels like the other's fall unless mutual identification breaks the see-saw (`CLM-JOHNSTONE-005, 006`). Well-meant remarks can implicitly claim superiority (`CLM-JOHNSTONE-009`). Combined with Collins's distinction between vertical **D-power** (order-giving deference) and horizontal **E-power** / status rituals (`CLM-COLLINS-020, 022`) and Busch's power-distance caveat (`CLM-BUSCH-055`), Tertius equalizes junior/senior pairings by **introducing via shared interests rather than titles** (`CLM-BUSCH-030, 067`) and giving the junior an **expert opener** where they teach or lead (`C5`, `CLM-PARKER-025`, `CLM-GERTNER-030`).
- **Offer / accept / block & obviousness (`[stage->coffee: clean]`):** Every utterance is an offer that can be accepted (building shared narrative) or blocked (shutting the partner down; `CLM-JOHNSTONE-022–028`). High-status players tend to block; low-status players tend to accept (`CLM-JOHNSTONE-026`). Trying to be "original" produces stiff, slow answers; inviting the concrete, obvious first answer unlocks real voice (`CLM-JOHNSTONE-033`). *(Theatrical insult/master-servant drills are quarantined `[stage->coffee: does-not-transfer]`, `CLM-JOHNSTONE-018–021`.)*

### 4.2 Conversational Hygiene, Curiosity, and The Six Conversations (Holleman + Turkle)
- **Four Mindsets & Four Ls:** Effective connection requires **Curiosity + Positive Regard + Investment + Mutual Sharing** (`CLM-HOLLEMAN-004, 007–009`; curiosity without warmth feels like interrogation, `CLM-HOLLEMAN-022`). Operationalized via the **Four Ls** — Letting others finish, Listening for transformation/spark/core values, Looking up (phone away), and Loving/warmth (`CLM-HOLLEMAN-016, 017, 041`).
- **Strong verbs, follow-ups, and the Six Conversations:** Weak state-of-being verbs ("How are you?") yield dead-end replies; strong action/experience verbs and follow-up questions unlock real talk (`CLM-HOLLEMAN-023–025` `[secondhand]`, `CLM-BUSCH-025, 042`). Five secular conversation pathways — **Social, Emotional, Physical, Cognitive, Volitional** — let Tertius vary openers and adapt to a person's preferred register (`CLM-HOLLEMAN-003, 026–030, 032, 033, 042`). *(Holleman's Christian Spiritual/evangelism/prayer layer is quarantined, `CLM-HOLLEMAN-011, 031, 034, 046`.)*
- **Solitude, silence, and the seven-minute rule (Turkle):** Solitude (Thoreau's first chair) builds the secure self needed to listen without using others as "spare parts" (`CLM-TURKLE-016, 017, 018`). Silences and "boring bits" are where real disclosure begins (`CLM-TURKLE-011, 012, 035`). Unstructured, agenda-free conversation beats transactional email (`CLM-TURKLE-024, 025, 027`).

### 4.3 Tacit Schemas & Non-Clinical Stance (Ecker)
- **Implicit emotional coherence (`[clinical->salon: clean]` as stance only):** People hold tacit, coherent mental models shaped by past experience that guide hesitation, enthusiasm, and preference without conscious articulation (`CLM-ECKER-001–005`). Pathologizing labels ("irrational," "defensive") are misleading (`CLM-ECKER-006`).
- **Non-interference & anti-counteractive discipline (`[clinical->salon: clean]` as stance; `does-not-transfer` as therapy):** Meet hesitation or surface-level answers with respectful curiosity — never argue, pep-talk, voice hidden-motive guesses aloud (`CLM-ECKER-014`), or push past an explicit choice to keep things light (`CLM-ECKER-020`, `CLM-JOHNSTONE-009`).
- **Preserved Tension → `canon-boundaries.md` (Emotional depth vs. workplace safety):** Holleman (`CLM-HOLLEMAN-045`), Turkle (`CLM-TURKLE-002`), Parker (`CLM-PARKER-046, 047`), and Busch (`CLM-BUSCH-018, 026`) prize realness and vulnerability, while Ecker's clinical safety guardrails (`CLM-ECKER-020, 034, 035`), Busch's power-asymmetry caveat (`CLM-BUSCH-054, 072`), and Tertius's Charter §2 forbid therapy, clinical probing, or unsafe intimacy in a 45-minute workplace coffee chat.

---

## 5. Rescue & Feedback Loops

### 5.1 Trio Composition & Rescue Mechanics
- **By-design vs. rescue trios (Spec wins):** A trio forms either **by design** (a third person bridges the other two, never as leftover padding) or as a **rescue** when a match loses availability (`CLM-SPEC-026, 027`). Prior pairs are never re-matched as a pair, but are strong trio material (`CLM-SPEC-025`).
- **Joint-constraint fragility (`[market->small-room: contested]`):** Roth's couples case shows joint preferences complicate stability and side-deals ripple (`CLM-ROTH-046`). When rescuing a stranded participant into an existing nearby pair, Tertius must re-check all hard invariants (`CLM-SPEC-030`) and reframe the intro naturally as a coherent trio (`C4`, `C5`) — and abstain cleanly if no compatible trio exists (`C4`).

### 5.2 Feedback Safety, Overload Detection, and Notebook Hygiene
- **Feedback safety & non-reciprocity (`[market->small-room: contested] [vintage]`):** Honest feedback flows only when giving it is safe from counterpart exposure or retaliation (`CLM-ROTH-036, 073`). Post-chat spark scores and "who else" nominations are strong signals (`CLM-SPEC-044`), with "who else" acting as a scarce, credible signal of interest (`CLM-ROTH-052, 071`, `CLM-BUSCH-040`).
- **Overload, restorative niches, and execution phases:** Shrinking availability or repeated declines signal overload, execution crunch (`CLM-BUSCH-057`), giver burnout (`CLM-BUSCH-056, 070`), or need for a restorative niche (`CLM-BUSCH-019`, `CLM-TURKLE-030`). Tertius holds or sends a warm, zero-pressure check-in respecting SMS rate limits (`CLM-SPEC-011, 044`, `C6`).
- **Provisional notebook & bias guards:** The cross-run notebook is lowest authority (`authority.yaml` Rank 6), size-capped, and periodically summarized (`CLM-SPEC-020`). Because of incubation lags (`CLM-BUSCH-007`), survivor/outcome bias (`CLM-BUSCH-061, 071`), strategic stated choices (`CLM-ROTH-032, 074`), and the "iPatient" data-reduction trap (`CLM-TURKLE-031, 042`), notebook hypotheses must stay tentative and never harden into permanent labels or personal gossip (`C6`).

---

## 6. Quarantined Mechanisms (Do Not Import into Tertius)

| Source | Quarantined Mechanism | Mark / Reason | Claims |
|---|---|---|---|
| **Ecker** | 7-step TRP, Coherence Therapy protocols, juxtaposition experiences, coherence empathy, reparenting, trauma re-enactment | `[clinical->salon: does-not-transfer]` — STRICTLY FORBIDDEN (Charter §2) | `CLM-ECKER-021–033, 036, 038, 039` |
| **Holleman** | Christian theology, Scripture, prayer, evangelism, faith-framed Spiritual conversation | Out-of-scope sectarian framing for secular workplace salon | `CLM-HOLLEMAN-011, 031, 034, 046` |
| **Johnstone** | Theatrical insult games, master-servant drills, comedy/tragedy status-loss exercises | `[stage->coffee: does-not-transfer]` — unsafe outside stage contract | `CLM-JOHNSTONE-018–021` |
| **Roth** | Deferred-acceptance rank-list clearinghouses, kidney chains, commodity grading, repugnance/legality policy | `[market->small-room: does-not-transfer]` — wrong preconditions/scope | `CLM-ROTH-043, 044, 060, 061, 066, 067` |
| **Gertner** | Ruthless public idea-raking, AT&T monopoly horizon, ~15,000-person scale | `[market->small-room: does-not-transfer]` — anti-hospitable / unreplicable | `CLM-GERTNER-036, 038–043, 049` |
| **Johnson** | City-scale superlinear scaling & metropolitan subculture critical mass | `[market->small-room: does-not-transfer]` — scale mismatch | `CLM-JOHNSON-046, 047` |
| **Busch** | Ch. 4 "Good Energy" / quantum entanglement / karma; Ch. 9 38-item self-score as rubric | Scientifically scarce (author-caveated) / unvalidated rubric | `CLM-BUSCH-064` |
| **Turkle** | Automated "caring machines" / ELIZA-style faux-empathy | Violates Charter §2 & honest-broker boundary | `CLM-TURKLE-043–046` |
