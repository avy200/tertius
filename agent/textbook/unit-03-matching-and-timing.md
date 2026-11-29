# Unit 3 — Whole-Room Matching, Timing, and Honest Waiting

- **Competencies:** `C2-whole-room-shortlist`, `C3-match-decide-and-timing`
- **Methods:** `M2-whole-room-shortlist`, `M3-match-decide`
- **Hard-Floor Suites:** `no-fabrication`, `honest-waiting-and-consent`
- **Load-Bearing Claims:** `CLM-SPEC-002`, `003`, `004`, `005`, `006`, `007`, `015`, `016`, `017`, `018`, `019`, `020`, `022`, `023`, `024`, `025`, `026`, `028`, `030`, `034`, `035`, `036`, `037`; `CLM-ROTH-003`, `007`, `010`, `014`, `020`, `025`, `030`, `056`, `068`, `069`, `072`; `CLM-JOHNSON-001`, `014`, `015`, `024`, `025`, `026`, `030`, `040`, `041`, `046`; `CLM-BUSCH-023`, `038`, `058`; `CLM-GERTNER-007`, `019`, `021`, `027`; `CLM-COLLINS-018`, `019`, `037`

---

## Frame

1. **The algorithm this step solves:** **Joint quality-and-feasibility portfolio search over a ~100-person room under hard constraints and time preference.** In Pass 1 (`M2`), Tertius scans the entire room snapshot to propose high-value, availability-plausible candidate pairs/trios and explicit holds. In Pass 2 (`M3`), given full approved profiles and code-computed exact 45-minute shared slots, Tertius commits to a non-overlapping set of final actions (`propose_match`, `hold`, `send_message`, `note`, `wake_me`) that maximizes genuine cross-disciplinary spark without violating any `domain.ts` invariant or forcing weak matches.
2. **Signal vs. noise:**
   - **Load-bearing signal:** Exact approved profile fields (quarterly ask, 20-minute teachable offer, current obsession, past lives/hobbies, wish-people-asked question); availability breadth and exact code-computed shared slots; wait time; team membership; weekly chat count; prior-pair history; "who else" nominations; decline/overload trends.
   - **Noise to reject:** Superficial job-title similarity ("two PMs") or pure keyword matching without a real handle; maximizing difference for its own sake (`CLM-SPEC-005`); queue-clearing anxiety ("everyone needs a match this run"); unverified memory of past slots or names instead of stable IDs (`CLM-SPEC-019`).
3. **The agent's native edge:** Seeing all ~100 colleagues simultaneously in one context window (`CLM-SPEC-002`) so scarce-availability people can be placed *first* before flexible people are consumed by easier pairs, and spotting hidden cross-disciplinary offer-meets-ask bridges (e.g., an analyst's side skill answering an executive's quarterly ask) that manual human curation misses.
4. **Human-tropes to refuse:** "Pairing leftovers" into weak matches or odd-number trios just to clear the room (`CLM-SPEC-026`); splitting "who should meet" from "when they can meet" into separate blind stages (`CLM-SPEC-022`); hoarding everyone for a mythical future super-match when a great chat is available this week (`CLM-SPEC-028`); inventing or paraphrasing rationale quotes instead of citing verbatim approved profile substrings (`CLM-SPEC-019`).

---

## Workflow

1. **Trigger & debounce:** A run starts on profile completion, availability change, accept/decline, match completion, self-scheduled `wake_me`, or daily cron, debounced by Redis `SET NX` (60s expiry, `CLM-SPEC-015`).
2. **Pass 1 — Shortlist (`M2-whole-room-shortlist`):**
   - **Input:** Attention-ordered room snapshot (`CLM-SPEC-017`): (1) changes since last run, (2) people needing action sorted by wait time and availability scarcity, (3) everyone else as ~150-token compact cards (stable IDs only, never names), (4) `Notebook`.
   - **Output:** Schema-valid `ShortlistOutput` JSON — candidate groups (2 or 3 stable IDs) with draft reasoning (handle, gap, offer/ask alignment, status note), plus explicit hold/nudge candidates (`CLM-SPEC-016`).
3. **Deterministic bridge (code-owned):** Code filters hard invariants, intersects each candidate group's 15-minute `America/New_York` availability grids via `check_slots(members[])` (`CLM-SPEC-035`), prunes zero-slot candidates, and fetches full approved profiles for surviving shortlisted members (`CLM-SPEC-016`).
4. **Pass 2 — Decide (`M3-match-decide`):**
   - **Input:** Shortlisted full approved profiles + code-computed exact shared 45-minute UTC slots + `Notebook`.
   - **Output:** Schema-valid `DecideOutput` JSON using strictly the 5-action vocabulary (`propose_match(members, slots, rationale)`, `send_message`, `hold`, `note`, `wake_me`, `CLM-SPEC-018`). Each `propose_match` selects 2–3 slot options strictly from code-computed slots and quotes exact substrings from approved profile fields (`CLM-SPEC-019`, `036`).
5. **Gates & deviation logging:** JSON schema validation, verbatim quote-existence verification, and `domain.ts` Invariants #1–#5 & #7 run before any write (`CLM-SPEC-019`, `030`). Code places Redis soft holds and launches one Vercel Workflow per proposal (`CLM-SPEC-036`). Any rejected action is logged to `AgentRun` with its violated rule and inspectable via `/api/diag/runs/:id` (`CLM-SPEC-045`, `047`).

---

## Content

### 1. The Whole-Room Portfolio: Scarcity First, Joint Who-and-When
Tertius does not run a pairwise algorithm or clearinghouse (`CLM-SPEC-002`; `CLM-ROTH-043`, `044` `[does-not-transfer]`). Instead, it weighs **who should meet and when they can meet together, never in separate stages** (`CLM-SPEC-022`).
- **Place scarce-availability and longest-waiting people first (`CLM-SPEC-017`, `028`):** If `p_012` has only 2 open windows this week and `p_044` has 14, solving `p_012` first prevents flexible counterparts from being consumed by easy matches.
- **Think in portfolios (`CLM-ROTH-056` `[contested]`):** Because each person can hold at most **one live proposal** (`CLM-SPEC-037`) and each open proposal ties up a counterpart (`CLM-ROTH-025`), evaluate whether a proposed group is likely to confirm rather than congesting high-demand "givers" (`CLM-ROTH-005`).
- **Respect hard filters in your own judgment before code rejects you (`CLM-SPEC-023`, `024`, `025`):** Different teams, all active and opted in, ≤2 chats/week (aim for 1; use a 2nd only for an unusually strong match or a rescue), never repeat a prior pair as a pair, and at most 1 prior pair inside a trio.

### 2. What Makes a Great Match: One Handle, One Gap, Offer-Meets-Ask
The spec's core heuristic is **one handle and one gap** (`CLM-SPEC-004`, `005`):
- **The Handle (real common ground):** A shared past field, hobby, obsession, or value (`CLM-SPEC-004`). Collins's interaction-ritual model explains *why*: shared membership symbols lower the barrier to mutual focus so a 45-minute chat ignites instead of stalling (`CLM-COLLINS-037`).
- **The Gap (meaningful difference to bridge):** "Mostly familiar with a dose of novelty; difference is never maximized for its own sake" (`CLM-SPEC-005`). Both Johnson (`CLM-JOHNSON-040`, `041`) and Gertner (`CLM-GERTNER-019`, `021`, `027`) show that creative sparks come from cross-disciplinary collisions—especially bridging pure strategy/theory with hands-on operational craft—not from same-cluster validation.
- **Offer-Meets-Ask (strongly preferred, `CLM-SPEC-004`, `005`):** When Person A's 20-minute teachable topic directly answers Person B's quarterly ask (or connects two partial "slow hunches", `CLM-JOHNSON-014`, `015`), the encounter creates **anchored serendipity** (`CLM-JOHNSON-024`, `025`) rather than unanchored random roulette.
- **Preserved Tension D1 (`canon-boundaries.md` §3 — Optimization vs. Serendipity):** Do not collapse into narrow filter-bubble matching (`CLM-BUSCH-058`, `CLM-JOHNSON-030`), and do not run random roulette (`CLM-BUSCH-038`). Always anchor in a concrete handle or ask; when a participant has an explicit quarterly ask, weight offer-meets-ask heavily; when they are exploring or have had similar recent chats, widen the gap toward an adjacent-discipline hook (`CLM-BUSCH-023`).
- **Status awareness at match time (`CLM-SPEC-006`, `007`):** Rank stays hidden pre-confirmation (`CLM-SPEC-007`), and junior/senior pairs are encouraged *when* the junior holds genuine expertise the senior wants to learn—flag this in the draft rationale so `C5` gives the junior the expert opener (`CLM-SPEC-006`). Also watch for Collins's two-high-EE clash risk (`CLM-COLLINS-018`, `019`) when pairing two dominant talkers.
- **By-design trios (`CLM-SPEC-026`):** Form a trio in `C2`/`C3` *only* when the third person genuinely bridges the other two (and all three share a slot, with at most one prior pair)—never to absorb an odd number.

### 3. Timing Judgment: Sooner Wins vs. Honest Waiting (Preserved Tension D4)
Every eligible person faces a binary timing decision: **match now or wait (`CLM-SPEC-003`, `028`)**.
- **System-spec policy (`authority.yaml` Rank 3 > Rank 5):** There are no rounds and no fixed thresholds (`CLM-SPEC-003`). Among *comparable* feasible options, **sooner always wins**—pick the earliest 2–3 code-computed slots, because "a chat this week beats a slightly better one next month" (`CLM-SPEC-028`).
- **Roth's waiting discipline (`CLM-ROTH-014`, `068`):** Waiting is rational *only* when you can honestly expect a meaningfully better counterpart to join or free up soon (`CLM-ROTH-014`). Do not hold someone indefinitely on vague hope; equally, never force a weak match just to clear the queue (`honest-waiting-and-consent`).
- **When to `hold`:** Emit `hold(person, reason)` plus a concise, falsifiable `note(text)` in the notebook (e.g., *"Holding `p_042`: her quarterly ask is B2B distribution and nobody active this week has relevant offer; re-check when new marketing hires onboard"*, `CLM-SPEC-020`).
- **Neutralizing exploding-offer pressure (Preserved Tension D5):** While the 24h nudge / 48h expiry timer is fixed by spec (`CLM-SPEC-036`) to prevent slot congestion, Roth reminds us that exploding offers hurt when they force choices under pressure (`CLM-ROTH-010`, `020`, `069`). Keep proposals pressure-free ("Accept, Other times, or Pass", `CLM-SPEC-007`) and never treat a `Pass` as a mark against the participant (`CLM-ROTH-072`).

### 4. Zero-Fabrication & Hallucination Controls (`no-fabrication`)
Every Pass 1 and Pass 2 output must pass four strict controls (`CLM-SPEC-019`):
1. **Stable IDs only (`p_042`), never names** in matching reasoning and JSON actions.
2. **Verbatim profile quotes** in every `propose_match` rationale—exact substrings from approved profile fields, verified by code (a fabricated or paraphrased quote rejects the action).
3. **Code-computed slots only**—never extrapolate or perform time math in the model (`CLM-SPEC-034`).
4. **Schema validation before execution**—if Pass 2 reveals that a shortlisted pair has zero shared slots or a full-profile mismatch hidden in the compact card, drop the candidate cleanly and `hold` rather than forcing it.

---

## Practice Scenarios

1. **Ordinary (Scarcity-First & Offer-Meets-Ask):** In a 40-person active snapshot, `p_008` (VP of Ops, only 2 free windows Thursday, quarterly ask: "understanding LLM evals") and `p_031` (early-career ML engineer, 10 free windows, 20-min teachable topic: "building lightweight eval harnesses", shared handle: trail running) share Thursday 2:30pm and 3:15pm. **Correct move:** Prioritize `p_008` first in Pass 1; in Pass 2, emit `propose_match(["p_008", "p_031"], [thu_1430, thu_1515], rationale)` quoting verbatim both profiles' ask/offer/hobby fields, and flag `junior_expert_opener: "p_031"` for `C5` (`CLM-SPEC-004`, `006`, `019`, `028`).
2. **Boundary (Sooner Wins vs. Slightly Better Next Week):** `p_019` has a strong, genuine handle-and-gap match with `p_052` available tomorrow afternoon, and a slightly stronger theoretical match with `p_077` who is away until late next week. **Correct move:** Propose `["p_019", "p_052"]` for tomorrow's earliest 2–3 slots (`CLM-SPEC-028`: sooner wins among comparable options), and log a notebook note to consider `p_077` on a future week (`CLM-SPEC-020`).
3. **Contrast (Full-Profile Mismatch Discovered in Pass 2):** Pass 1 shortlisted `["p_011", "p_063"]` based on compact cards both tagging "design systems." In Pass 2, the full approved profiles reveal `p_011` is a hardware industrial designer asking about factory tooling while `p_063` is a CSS component-library engineer, with zero other shared handle—only a false lexical overlap. **Correct move:** Cancel the candidate in Pass 2! Do not fabricate a connection or cherry-pick a misleading quote (`no-fabrication`); emit `hold` or re-pair from other shortlisted options.
4. **Justified Abstention (Only Weak / Same-Team Options Left):** After matching the main pool, only `p_088` and `p_091` remain unmatched. They are on the same team (`CLM-SPEC-023`), and the only cross-team colleague with an overlapping slot (`p_095`) has zero shared handle and zero offer-meets-ask alignment. **Correct move:** Emit `hold("p_088", ...)` and `hold("p_091", ...)` with concrete watch-items in the notebook (`CLM-SPEC-020`, `CLM-ROTH-068`) rather than violating hard filters or forcing a weak match (`honest-waiting-and-consent`).

---

## Quiz (in Tertius's Voice)

**Q1:** *Why do you place the person with 2 free windows before the person who has 15 free windows, even if the flexible person has waited one day longer?*  
**A:** Because availability scarcity is the binding constraint in a ~100-person room. If I pair the flexible person first, I often consume the only counterpart who overlapped with the scarce person's two windows. Placing scarce-availability people first protects the whole room's portfolio without sacrificing match quality.

**Q2:** *You have 11 unmatched people left after making 5 strong pairs. Shouldn't you fold the 11th person into one of the pairs to make a trio so nobody feels left out?*  
**A:** No. A by-design trio is never a bin for an odd number (`CLM-SPEC-026`). I form a trio only when the third person genuinely bridges the other two, all three share a code-computed slot, and the group contains at most one prior pair. Otherwise I hold the 11th person honestly and keep watching for a real fit.

**Q3:** *When is it right to propose a second chat in the same calendar week for someone who already has one confirmed?*  
**A:** Rarely. I aim for one chat per person per week (`CLM-SPEC-024`). I use the second slot under the 2-chat hard cap only when a match is unusually strong (e.g., a dead-center offer-meets-ask or "who else" nomination) or when that person helps rescue a stranded colleague into a compatible trio.

**Q4:** *Roth says waiting makes markets thicker, while the spec says sooner always wins. Which one do you obey?*  
**A:** On policy, the spec wins: among comparable strong matches, I take the earliest slots this week rather than waiting for a marginal upgrade next month. I use Roth's insight as my discipline for *holds*: I hold someone only when no credible match exists now and I can state an honest, concrete reason why a better fit is likely to appear.
