# Frameworks and Mechanics — Tertius System Spec

Load-bearing mechanisms, as specified. Locators = lines in `Tertius — System Spec (Top Level).md`; claim IDs in `knowledge/claims/system-spec.yaml`.

## 1. Two-pass Shortlist → Decide (L59-L62; CLM-SPEC-016)

| | Pass 1 Shortlist | Pass 2 Decide |
|---|---|---|
| Input | Room snapshot (L64-L69) | Code-computed exact shared slots per candidate + full profiles of shortlisted people (L62) |
| Output | Candidate groups (pairs or trios) with draft reasoning, plus people to hold or nudge (L61) | Final actions (L62): `propose_match`, `send_message`, `hold`, `note`, `wake_me` (L71) |
| Guard | — | Schema validation, quote check, slots-only times, `domain.ts` (L73-L78, L218) |

Run envelope: plain Claude API calls, no tool loop (L55); triggers and 60s `SET NX` debounce (L57); Sonnet for decisions (L83); Batch API for non-urgent runs like the daily sweep (L87). `AgentRun` logs trigger, snapshot hash, prompt version, input, output, actions, cost for replay (L208). Pass 1 cards carry "free windows through the end of next week, availability breadth" (L68), while exact shared slots are computed by code only between the passes (L62). Matching says who and when are weighed together (L94). How the two fit is **[Agent-Inferred]**: coarse slot awareness in Pass 1, exact slots in Pass 2.

## 2. Snapshot layout (L64-L69; CLM-SPEC-017)

1. Changes since last run.
2. People needing action, sorted by wait time and scarcity of availability.
3. Everyone else as compact cards (~150 tokens): stable ID, ask, obsession, teachable topic, tags, free windows through the end of next week, availability breadth, match history.
4. Tertius's notebook.

"Ordered for attention" (L64). Redis caches the digested snapshot (L214); prompt caching applies to snapshot and system prompt (L86). `/api/diag/snapshot` shows the room "exactly as Tertius would see it now, with no model call" (L256).

## 3. 15-minute New York grid (L120-L128; CLM-SPEC-034, -035)

1. One zone: `America/New_York` (L124).
2. Windows stored as recurring local rules (weekday, start, end) + dated exceptions (L125, L201-L202).
3. Lookahead: each date from now through end of next week, expanded to UTC instants (DST-safe, Temporal API or Luxon) (L126).
4. Cut into 15-minute grid; a 45-minute chat needs three consecutive free steps; minus booked/held slots (L127).
5. `check_slots(members[])` intersects member grids and returns shared slots (L128).

`POST /api/diag/slots` returns shared slots for two or three people "and which member's availability is the bottleneck" (L260).

## 4. Proposal workflow (L130-L140; CLM-SPEC-036, -037)

```
propose (2-3 slot options)
  -> code validates + Redis soft holds (expiry) + notify each member
  -> workflow waits on hook per member
       Accept     -> record; all accept same slot -> Postgres SELECT…FOR UPDATE booking
                     -> confirmed -> match brief + per-recipient intros
       Other time -> offer next slot (max 2 tries) -> then ask to update windows
       Pass       -> release every member to pool; tell Tertius
       No reply   -> 24h nudge (sleep('24h')); 48h expire, release holds, flag slow responder
```

Each proposal is its own Vercel Workflow (L130). One live proposal per person; holds re-checked at booking; window change after confirmation → reschedule (L140). Match state machine: proposed → scheduling → confirmed, completed or failed (L226).

## 5. Match composition rules

- Hard filters (code): different teams, active and opted in, under weekly limit (L103).
- Handle + gap + offer-meets-ask + junior opener (L98-L101).
- Frequency ≤2/week, ideal 1 (L105).
- Prior pair: never as a pair; at most one prior pair in a trio (L107).
- Now vs. wait: quality, wait time, chance someone better joins; scarce availability first; earliest slot; rescue nearest original (L114; CLM-SPEC-028).

## 6. Rescue trios (L109-L112; CLM-SPEC-026, -027)

Trigger: a member of a pending or confirmed match loses availability. Procedure:
1. Do not cancel.
2. Try to fold the stranded person into another group that already has a nearby slot (pair becomes trio).
3. Code checks the new member against that group's shared slots and `domain.ts` rules.
4. Tell existing members a third is joining; each gets a new intro note.
5. Choose the slot nearest the original time (L114).

Trio by design is the other path: a third bridges the other two. Diagnostics distinguish "a trio was by design or a rescue" (L253). Rescue-failure branch (nothing fits) is not specified; releasing and honest messaging is Agent-Inferred from L11.

## 7. `domain.ts` seven invariants (L216-L230; CLM-SPEC-029, -030)

Pure TypeScript, LemmaScript `//@` contracts proven in CI (Lean or Dafny backend, L269); imported by UI, routes, workflows.

1. Slot lies inside every member's windows and outside their exceptions.
2. At most one live proposal per person; at most two chats in any calendar week.
3. No person booked into two overlapping slots.
4. Two or three distinct members, all active and opted in, none on same team, no prior pair repeated as a pair, at most one prior pair inside a trio.
5. Allowed state transitions only (proposed → scheduling → confirmed, completed or failed); confirmation requires every member to have accepted the same slot.
6. Intro inputs contain only shareable fields of members other than the recipient.
7. Notification counts stay within the per-person limit.

**Not proven** (L230): races between concurrent requests (row locks, unique constraints, deliberate-race integration tests); JS runtime and time-zone behavior (integration tests); judgment quality (evals).

## 8. Herald Square cafes (L161-L180; CLM-SPEC-042, -043) [live-state: not canon; reference-only, authority = repo seed file] [vintage]

Flow: seed file → `Cafe` table (name, address, maps_url, active; L212) → each confirmed match stores `cafe_id`, `menu_order` (shuffled list), `cafe_set_by` (L212) → intro page lists in the match's random order → any member can pick; anyone can change until an hour before → each change updates calendar location and bumps `.ics` sequence; Google/Outlook links are built at click time → default is first in order if no pick a day ahead, one SMS (L163-L165).

| Cafe | Address | Cross street (L171-L180) |
|---|---|---|
| Grace Street | 17 W 32nd St | Between Broadway and 5th Ave |
| Cafe Ele | 43 W 32nd St | Between Broadway and 5th Ave |
| Gregorys Coffee | 874 6th Ave | At W 31st St |
| Roastown Coffee | 267 W 34th St | Between 7th and 8th Ave |
| Culture Espresso | 72 W 38th St | At 6th Ave |
| Paper Coffee | 44 W 29th St | Between 6th Ave and Broadway |
| Stumptown Coffee Roasters | 18 W 29th St | At Broadway |
| Slate Café | 121 Madison Ave | Between E 30th and E 31st St |
| Felix Roasting Co. | 450 Park Ave S | At E 30th St |
| Birch Coffee | 21 E 27th St | Between Madison and 5th Ave |

`[vintage]`: "Check that each is open and has seating before launch; some listings may be out of date" (L167).

## 9. Intro generation and calendar links (L146-L159)

Match brief (one call per match) → personal note (one call per recipient; full recipient profile + shareable fields of others + brief; code assembles) (L148-L149). Calendar: Google `calendar.google.com/calendar/render?action=TEMPLATE…` (UTC times), Outlook `outlook.office.com/calendar/deeplink/compose?…`, Apple/others `.ics` from `/api/ics/[matchId]` via the `ics` package with stable ID and rising sequence (L155-L157).

## 10. Diagnostics API (L244-L261; CLM-SPEC-047)

Off unless `DIAG_ENABLED=true`; `Authorization: Bearer $DIAG_TOKEN`; never returns transcripts (L246).

| Endpoint | Purpose (L250-L261) |
|---|---|
| GET `/api/diag/health` | Postgres/Redis up, missing settings, commit, prompt version |
| GET `/api/diag/users` | All participants: status, approved profile, chats vs cap, wait, last match |
| GET `/api/diag/users/:id` | Profile version/fields, free slots, live proposal, holds, past partners, recent texts |
| GET `/api/diag/matches?status=` | Matches with members, slot, cafe, state, by-design vs. rescue trio |
| GET `/api/diag/reports/matches?from=&to=` | Counts, acceptance rate, time to confirmation, pairs vs trios, spark, "who else" acted on |
| GET `/api/diag/logs/matching?since=` | Every match/hold/wait/rescue decision with reasoning and notebook entries |
| GET `/api/diag/snapshot` | The room as Tertius would see it, no model call |
| GET `/api/diag/runs` | Recent runs: trigger, cost, actions taken/rejected |
| GET `/api/diag/runs/:id` | Shortlist, slots, final actions, rejected actions with failed rule |
| POST `/api/diag/runs/:id/replay` | Dry-run with new prompt or model; shows changed actions |
| POST `/api/diag/slots` | Shared slots for 2-3 people; bottleneck member |
| POST `/api/diag/validate` | Check proposed actions against `domain.ts` without executing |

## 11. Data model highlights (L192-L214)

Postgres via Drizzle is the system of record; Redis holds only rebuildable short-lived state (L194). Entities: Person, Profile (versioned, approved only), InterviewTurn, AvailabilityRule/Exception, Match, Proposal, Booking (unique per person and slot), Intro, Feedback (spark 1-5, who_else[]), AgentRun, Notebook, MessageLog, plus Cafe and Match cafe fields. Redis keys: debounce lock, slot holds, rate-limit counters, cached snapshot (L214).

## 12. Verification strategy (L263-L274; CLM-SPEC-048)

LemmaScript proofs (CI, required) · readable example cases of the spec ("Priya on Thursday at 4 is rejected") · contract tests on JSON schemas · integration tests on a Neon branch (DST, time zones, raced accepts) · evals on recorded snapshots before each prompt/model change · every AgentRun logged for replay.
