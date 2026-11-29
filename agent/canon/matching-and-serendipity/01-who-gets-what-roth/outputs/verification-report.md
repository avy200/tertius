# Verification Report: matching-and-serendipity/01-who-gets-what-roth (Gate G2)

**Verifier:** verifier-2 (maker != verifier). **Source:** `source/clean/chapters/` read directly. There is no integrity-report problem to flag.
**Audited:** 6 outputs and `knowledge/claims/01-who-gets-what-roth.yaml` (76 claims: 67 sourced, 9 Agent-Inferred).

## Verdict: ACCEPTED (after re-check of #39 fixes)

Initial verdict was `RETURNED FOR CORRECTION` (3 blocking fixes). On re-check of the changed lines:
- **B1 fixed:** `CLM-ROTH-074` now states Boston accurately (~80% assigned their listed first choice, many parents reporting safe, strategic choices) and `do-and-dont.md` DON'T 5 now says "partly hid".
- **B2 fixed:** "first/primary design objective" softened in `do-and-dont.md` DO 2 and `summary.md` §4, with any ranking labeled `Agent-Inferred`.
- **B3 fixed:** `do-and-dont.md` DO 1 and DO 5 now explicitly tag the distiller's inference as `[Agent-Inferred]`.
- **Non-blocking N1–N8 also fixed:** mark consistency (`CLM-ROTH-025`, `F3`, `CLM-072`/`074`), `CLM-003` scope inference label, Nielsen/secondhand cleanup, `CLM-061` wording, ch08/09 locators, Stage-4 hypothesis labels + "narrowing", and new Stage-4 item 8 (proposal window vs. spec 24h/48h expiry).

Depth caveat remains carried forward for Stage 4: chapters 08, 09, and 17 were skimmed and Notes were unread; all extracted claims from those chapters are verbatim-verified.

---

### Initial Audit Record (pre-fix)

## Independent mechanical checks (my own scripts, not the distiller's)

- **Claim quotes:** 67 of 67 sourced `quote` fields are verbatim substrings of the cited chapter file. 0 are in the wrong file. 0 are on the wrong line (±1). The 9 Agent-Inferred claims correctly carry `quote: null`.
- **Prose quotes:** 57 quoted spans in the six outputs, split on ellipses, all appear verbatim in the source (case-insensitive, ignoring emphasis marks).
- **Named people and numbers:** hand-checked against the source and all present:
  - 30,000 unmatched students
  - 80 percent
  - six attempts 1983-2002, abandoned in 2013
  - Walter Cook
  - Hendren, Peranson, Delmonico, Edwards
  - Kozinski
  - 20 percent roses
  - two AEA signals
  - Covisint
  - Boston's 2006 redesign

## V2 checks

| Check | Result |
|---|---|
| Source fidelity | Pass except B1. |
| Inference discipline | Fail on B1 and B2 (below). The Agent-Inferred layer is otherwise clean and well separated. |
| Conflict preservation | Pass. A1-A7 preserve Roth's internal tensions (wait vs. quick, stability vs. social goals, information vs. privacy, costly vs. scarce signals, A5 individual vs. group rationality, A6 design vs. adoption). §D keeps the author-contested points. The mandatory Stage-4 section is present. |
| Applicability | Pass with non-blocking issues (N1, N2). The marks are used and justified, and `does-not-transfer` is correct on DA, TTC, chains, repugnance and commodity-ization. |
| Competency relevance | Pass. `consumers` map to C1-C6. |
| Doctrine compliance | Pass with N5. No fabricated quote. No silent resolution. The Stage-4 items are mostly questions. |

## Blocking fixes

1. **Misstated number.** CLM-ROTH-074 says "Boston's 80 percent of first choices that were strategic". The source (14, L131) says about 80 percent were assigned the school their parents *listed* first, and "many of those parents" were "simply getting safe, strategic choices". The strategic share is never quantified.
   - Rewrite CLM-074's statement accordingly.
   - Fix `do-and-dont.md` DON'T 5, which says the 80 percent "hid strategic reporting". Say "partly hid".
   - Check that `summary.md` §2 ("~80 percent got their listed first choice, but many…") stays as written. It is correct.
2. **"First/primary design objective" overstates the source.** The claim is CLM-007, plus CLM-030.
   - CLM-007 says "*Sometimes* the goal of the market designer is to reduce the need to game the system".
   - CLM-030 says a market "will have trouble giving people what they want if it doesn't make it safe for them to try to get what they want".
   - Roth never ranks safety first.
   - Fix `do-and-dont.md` DO 2 ("first design objective") and `summary.md` §4 bullet 1 ("primary design objective"). Either soften to "a necessary condition" or tag `[Agent-Inferred]` and drop the `[Roth: …]` attribution.
3. **Unmarked inference attributed to Roth.** `do-and-dont.md` DO 5, "Propose to a person only when you can say why this counterpart", is cited `[Roth: CLM-025, 026]`. Those claims only say that an offer goes to one counterpart and occupies them while open. The imperative is the distiller's. Tag it `[Agent-Inferred]`. Check DO 1 ("diagnose before remedy") the same way. It is a method observation (CLM-016, 048), not a rule Roth states.

## Non-blocking caveats (fix now or carry)

- **N1 Mark consistency.** Pairs and aggregates conflict:
  - `failure-modes.md` F3 is `[contested]` and cites CLM-018, but CLM-018 is `clean`.
  - CLM-025 is `contested` but its twin CLM-026 is `clean`.
  - Agent-Inferred claims CLM-072 and CLM-074 carry `clean`. An inference cannot be more transferable than its Roth basis. Use `contested`.
  - State in the file header that F-entry marks are aggregates, and give the rule.
- **N2 Scope inference unlabeled in a claim.** CLM-003's scope says "a ~100-person room is thin by construction". That is Agent-Inferred and should say so. Most other scopes do.
- **N3 Secondhand marking.**
  - `canon-ambiguities.md` §B lists the Nielsen ratings study (done by Roth, Fréchette and Ünver) and Chen-Sönmez as `[secondhand]`. No claim uses either. Roth co-authored the Nielsen study, so it does not fit the definition of a third-party study that the author summarizes.
  - CLM-053 (the AEA signaling mechanism, where Roth chaired the committee) is correctly not secondhand.
  - CLM-023 and CLM-054 are correctly `[secondhand]`.
  - Drop Nielsen and Chen-Sönmez from the list, or add claims for them.
  - `summary.md` §2 "CLM-052, 053, 054 `[secondhand]`" reads as if all three are secondhand. Only 054 is.
- **N4 Minor overstatement.** CLM-061 says standardization removes "most congestion". The source says "one of the main sources of congestion". Align the statement.
- **N5 Stage-4 section characterizes unread sources.** Items 2, 4, 5 and 6 assert positions of Johnson, Busch, Parker and the conversation and depth sources. Item 5 says "Parker-style purposeful inclusion", while PROCESS §5 frames Parker as purposeful *narrowing*. Add a line saying these are hypotheses, not findings. Fix the wording of item 5. Items 1 and 2 are seeded in PROCESS §5.
- **N6 Locators.** For chapters 08 and 09 (and the skimmed 17) the claim locators use placeholder section names: "(kidney exchange design narrative)" and "(commodity vs matching markets)". The quotes verify, but real headings or paragraph anchors are better.
  - CLM-059 and CLM-060 are not in the load-bearing set (CLM-060 is `does-not-transfer`).
- **N7 Depth caveat accepted.** The distiller skimmed chapters 2-3 and 9 (the files `08`, `09` and `17`) and did not read the Notes. All claims from those chapters have verified quotes. No claim depends on unread text. `summary.md` §5 discloses this. Accepted, but a Stage-4 reader must not treat Roth's coverage of kidney exchange or school choice as complete.
- **N8 Spec interaction.** DO 7 ("response window long enough that the person can know their alternatives") and its Agent-Inferred claim CLM-069 pull against the spec's fixed 24h/48h expiry. The file says "the spec wins on policy facts", which is correct. Ensure canon-ambiguities or Stage 4 lists it as a tension, not a rule. Item 1 covers wait vs. sooner, but not proposal-window length.

## Answers to the distiller's specific questions

- **`[market->small-room]` clean vs. contested.** Mostly defensible; see N1 for the exceptions.
- **`[secondhand]` marks.** Correct on Budish (CLM-023) and Lee-Niederle (CLM-054). The Nielsen mark is wrong or moot (N3).
- **Agent-Inferred claims 068-076.** Properly marked and bounded, with scopes naming the Roth anchor. The only issue is that 072 and 074 carry `clean`.
- **Failure-modes 4-axis entries.** Complete and consistent. F14 correctly splits CR into Author-Explicit and Agent-Inferred. F16 has no Tertius reading, which is fine.
- **Is `voice-and-craft.md` rightly THIN?** Yes. It declares the status, gives no padding, and says what the source does not provide. The "Iron Law of Marriage" is correctly flagged as a joke, not a claim.
- **Is the Stage-4 section only questions?** Mostly. See N5.
- **Summary length.** About 1,370 words against a 1,500-2,000 target. Accepted, since the distiller did not pad and disclosed it.
