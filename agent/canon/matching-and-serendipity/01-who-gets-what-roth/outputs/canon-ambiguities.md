# Canon Ambiguities — Roth, *Who Gets What — and Why*

Internal tensions, scope limits, and unstated assumptions in the source. Nothing here resolves a tension. Cross-source items appear only in the closing section as questions for Stage 4. Locators are chapter files in `source/clean/chapters/`; claim IDs refer to `knowledge/claims/01-who-gets-what-roth.yaml`.

---

## A. Internal tensions (inside Roth)

**A1. Wait for a thick market vs. be quick.** Chapters 4–6 praise waiting (a clearinghouse "worth waiting for", CLM-014) while chapter 6 is titled "Why Thicker Needs to Be Quicker" and opens with a "Goldilocks principle": "they mustn't be too hot or too cold" (13, opening). Roth treats these as complementary (timing *and* a mechanism), but the book gives no formula for how long a market should wait. `Author-Consistent` but unquantified.

**A2. Stability vs. social goals.** Stability explains why clearinghouses survive (CLM-040–042), yet the Rural Hospitals theorem shows a stable voluntary match cannot be steered toward a social goal (CLM-047). Roth accepts this limit (16 § Centralized Marketplaces Versus Central Planning) without saying when a designer should relax stability.

**A3. Information needed vs. privacy.** "Markets depend on reliable information" (14 § A Good Name) yet "there can sometimes be too much information sharing" (14 § Too Much Information; CLM-037). Roth offers no rule for the right amount; each market's culture settles it (CLM-016).

**A4. Costly signals are efficient or wasteful.** Costly signals are credible precisely because they are wasteful (peacock's tail, college degree, long restaurant lines), but auctions are called the one case where the signaler's cost equals the recipient's benefit (18 § Auctions as Signals). Scarce-but-costless signals (two per candidate) are presented as a third path (CLM-052). The book does not say which type is preferable for a small, cooperative setting.

**A5. Cheating just a little is rational.** Judges who jumped the gun "went only a *little* early" because that was the most attractive option (12 § Ballroom Dancers Meet Courtroom Gladiators), while the same chapter shows the whole market suffered. Roth treats this as a design failure, not a character flaw — but it also means individual rationality and group welfare diverge, with no designer-free way out (CLM-012).

**A6. Design vs. adoption.** A better design "isn't always rewarded" (12; CLM-024); the clerkship case is predicted to unravel again. Roth is simultaneously confident in design and frank that adoption is political. The book does not evaluate how often good designs fail to be adopted.

**A7. Optimism about repugnance.** Roth argues for treating repugnance respectfully (CLM-064) and also that bans create black markets (CLM-067), proposing designs such as kidney exchange and regulated compensation. He concedes "I don't have a similar optimism about being able to successfully change laws that forbid kidney sales" (20 § Saving More Lives). `Author-Contested` in the wider debate; out of scope for Tertius.

## B. Scope limits

- **Scale and institutions.** Every worked case has thousands of participants, a clearinghouse, a rank-list protocol, or legal force (NRMP ~20,000 doctors and ~4,000 programs per 07 § Market Design). Tertius runs ~100 voluntary colleagues. `[market->small-room: contested]` is the default for mechanisms; `[does-not-transfer]` for deferred acceptance, top-trading cycles, kidney chains, spectrum auctions.
- **Two-sided with explicit preferences.** Roth's stability results assume each side can rank the other. In a social-matching setting, preferences are unobserved, partly unformed, and only partly stated; the book does not address elicitation of preferences by interview.
- **Adversarial participants.** Law firms, judges, and surgeons have strong incentives to defect. Colleagues in a voluntary coffee program may have weaker incentives; the book does not say how much weaker.
- **No account of serendipity.** Roth's goal is to match preferences well; he does not discuss value created by unplanned combination. (Seeded Stage-4 disagreement: matching optimization vs. engineered serendipity.)
- **No account of one-off, small-stakes encounters.** Costs and benefits in the book are jobs, schools, organs, and spectrum licenses. A 45-minute coffee is orders of magnitude smaller; the congestion and safety logic may or may not scale down.
- **Vintage.** 2010–2014 platforms (Airbnb, Uber, eBay, Google, flash crash, Boston's 2006 redesign). `[vintage]`.
- **Secondhand studies.** The Lee–Niederle rose experiment (CLM-054) and the Budish–Cramton–Shim proposal (CLM-023) are third-party work summarized, not inspected: `[secondhand]`. The Chen–Sönmez Boston lab experiment is reported by Roth but no claim here rests on it. The Nielsen ratings analysis was Roth's own (with Fréchette and Ünver), so it is not secondhand. Several studies are co-authored by Roth or his students, which is relevant to independence of evidence.

## C. Unstated or weakly supported assumptions

1. **Success metric.** Roth admits "It's often hard to get a quantitative measurement of how well a matching market is performing in some ultimate sense" (11 § Make Me a Match, Catch Me a Catch; L71). The book therefore uses participation, lack of circumvention, and viewership as proxies.
2. **Participants know their own preferences.** The argument that stating true preferences must be safe presumes there are true preferences to state. The book acknowledges that "everyone has to puzzle through not only their own desires but also those of everyone else" (07 § Marketplaces) but does not discuss preference formation.
3. **Voluntary compliance under stability.** The claim that unstable clearinghouses fail rests on participants being able to find blocking partners that an applicant need only "make two phone calls" (16 § A Cure for What Ails Doctors). In a room where people do not know each other's availability, the circumvention mechanism is weaker. `[Agent-Inferred]`
4. **Exhortation never works.** Roth shows several failures of voluntary restraint but little evidence on communities with strong norms. `[Agent-Inferred]`

## D. Author-Contested or positional points (not to be flattened)

- Whether cash should be allowed for kidneys (Roth presents both sides and does not state a final policy; CLM-066, 067).
- Whether a one-per-second batch market for finance should be adopted — a proposal by Roth's student, endorsed by NY Attorney General, not adopted at writing (CLM-023 `[secondhand]`).
- Rule-making vs. enforcement for judges' hiring: Judge Kozinski's view ("We are, after all, training courtroom gladiators not ballroom dancers") is quoted against Roth's own account that all would be better off with later hiring (12 § Ballroom Dancers Meet Courtroom Gladiators).

---

## Cross-source tensions to carry to Stage 4

Questions, not conclusions. Each asks what Stage 4 must decide when Roth meets another canon source or the system spec. Items 2 and 4–6 mention other sources by their seeded descriptions in `docs/MINDPRINT-PROCESS.md` §5 and the brief; the distiller has **not read those sources**, so those items are **hypotheses**, not findings.

1. **Match sooner vs. wait for a thicker market** (seeded). Roth's case for waiting presupposes a credibly thick, trustworthy later market (CLM-014, 068). The system spec's bias, per `docs/MINDPRINT-PROCESS.md` §5, is that a good chat this week beats a slightly better one next month. Which holds in a ~100-person room, and for which participants? Where the spec states a system or policy fact, the spec wins.
2. **Matching optimization vs. engineered serendipity** (seeded; hypothesis about unread sources). Roth clears known preferences; Johnson and Busch value unplanned hooks. Does safe honest preference-stating (CLM-030) conflict with leaving room for unexpected pairings?
3. **Market-scale mechanisms vs. a small voluntary room** (`[market->small-room]`). Which of CLM-003–CLM-006, 025–028 survive when the "market" has ~100 people, no clearinghouse, and no binding commitments?
4. **Honest revelation vs. status and privacy** (hypothesis about unread sources). Roth's safe-to-reveal principle (CLM-030, 037, 072) meets conversation and status sources on how people hide or display rank. Does making it safe to state preferences require hiding rank until after confirmation?
5. **Signals of interest vs. gathering rituals** (hypothesis about unread sources). Roth's scarce-signal logic (CLM-052, 071) may conflict with Parker-style purposeful narrowing (PROCESS §5) and with who-else nominations as strong signals. Where is the line between a credible signal and a popularity contest?
6. **Feedback safety vs. depth** (hypothesis about unread sources). Roth's anonymity lesson (CLM-036, 073) may conflict with sources urging depth and vulnerability. How honest can post-chat feedback be when the room is small and identifiable?
7. **Commodity-ization vs. personal fit** (hypothesis). Roth's thickness gains from standardization (CLM-061) conflict with sources treating each person as a distinct handle-and-gap. Is there any safe standardization (profile formats) that thickens without flattening?
8. **Proposal windows vs. exploding-offer pressure.** Roth defines an exploding offer by forcing a reply before other options are known (CLM-020, 069). The spec, which wins on policy facts, nudges at 24 hours and expires a proposal at 48 hours, releasing holds and flagging the person as slow to respond (spec L138). Is that expiry a neutral housekeeping rule or does it recreate exploding-offer pressure, and what does "slow to respond" do to later matching? Roth's cases are competitive markets; the room may not be. This is a question for Stage 4, not a finding.
