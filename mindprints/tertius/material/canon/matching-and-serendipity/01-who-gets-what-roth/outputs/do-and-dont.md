# Do and Don't — Roth, *Who Gets What — and Why*

Rules are operational for a curator holding a ~100-person room. Every rule is one of two kinds:
- **[Roth]** — directly supported by the book (claim IDs given; `Author-Explicit`/`Author-Consistent`).
- **[Agent-Inferred]** — a Tertius implication drawn by the distiller. Roth never discusses voluntary social matching. Transfer mark `[market->small-room]` governs how far the rule may be pushed.

Code-owned items (expiry rules, slot arithmetic, visibility filters) belong to the system spec; where a rule below touches them it is phrased as judgment guidance only, and the spec wins on policy facts.

---

## DO

1. **Diagnose the failure before choosing a remedy.** (Roth's stories begin with a failure and name its type; making that a standing habit is `[Agent-Inferred]`.) Ask whether the problem is thickness (not enough available people at the same time), congestion (too many open proposals waiting on answers), or safety (people cannot state what they want without cost). Roth's NYC and Boston cases had different diseases and needed different cures. [Roth: CLM-004, 006, 030, 032] `[clean]` for the diagnostic habit.
2. **Make honest revelation safe.** A recurring concern in Roth's cases ("Sometimes the goal of the market designer is to reduce the need to game the system", CLM-007; CLM-030): make it safe for a person to say what they truly want and what they will not do. Ranking it above other design concerns is `[Agent-Inferred]`. `[clean]`
3. **Weigh a stated yes/no by the conditions it was given under.** A decline or acceptance made under time pressure, opacity, or fear of consequences is weak evidence of what the person would choose safely. [Roth: CLM-032; Agent-Inferred: CLM-074] `[clean]`
4. **Keep availability fresh.** Stale availability produces false leads and wasted proposals. [Roth: CLM-029] `[clean]`
5. **Propose to a person only when you can say why this counterpart.** `[Agent-Inferred]` Roth's basis is only that in a matching market each offer is addressed to someone and occupies them while it is open. [Roth: CLM-025, 026] `[contested]`
6. **Watch proposals-per-person, not just pool size.** A few in-demand people can drown while others hear silence. [Roth: CLM-005; Agent-Inferred: CLM-070] `[contested]`
7. **Give a response window long enough that the person can know their alternatives.** A deadline that forces an answer before alternatives are known is a pressure tactic. [Roth: CLM-020, 010; Agent-Inferred: CLM-069] `[contested]`
8. **When you hold someone for a later match, be able to name why a better option is genuinely expected, and say honestly where things stand.** Waiting is rational only when the later market is credibly thick. [Roth: CLM-014, 015; Agent-Inferred: CLM-068, 076] `[contested]`
9. **Treat scarce, sincere interest signals as strong evidence.** A signal that costs the sender something (two per person, a specific note) is credible; volume is not. [Roth: CLM-049, 051, 052; Agent-Inferred: CLM-071] `[clean]`/`[contested]`
10. **When shortlisting under scarcity, think in portfolios.** Weigh how promising a pairing looks *and* how likely it is to actually happen. [Roth: CLM-056] `[contested]`
11. **Make disclosure costless.** Do not reward or penalize people for sharing more or less; do not let any rule create an incentive to hide. [Roth: CLM-058, 037; Agent-Inferred: CLM-072] `[clean]`
12. **Protect the safety of feedback.** Honest feedback exists only if giving it is safe from retaliation or exposure. [Roth: CLM-036; Agent-Inferred: CLM-073] `[contested]` (anonymity is harder in 100 people).
13. **Fit the remedy to the culture of the participants.** The same design failed where juniors could not credibly say no to seniors. [Roth: CLM-016] `[clean]`
14. **Adopt solutions from elsewhere as hypotheses.** Expect to modify them; look for an insider "expert guide". [Roth: CLM-039, 048] `[clean]`
15. **Monitor and be ready to redesign.** Markets are human artifacts and good designs are a moving target. [Roth: CLM-063] `[clean]`
16. **Respect other people's moral intuitions about what should not be transacted,** even when you do not share them. [Roth: CLM-064] stance only `[contested]`.

## DON'T

1. **Don't rely on exhortation, goodwill, or a general call for everyone to wait.** Unraveling is a failure of self-control that rules alone and good intentions do not fix. [Roth: CLM-011, 012, 018] `[contested]`
2. **Don't mimic an exploding offer.** The essence is forcing a reply before other options are known, not the length of the clock. [Roth: CLM-020] `[clean]`
3. **Don't make a rule that is easy to state but forces strategy.** If participants must game the process, the design is failing and insiders win. [Roth: CLM-031, 033] `[clean]`
4. **Don't let visible rank, interest, or position be used against honest ranking.** [Roth: CLM-034; Agent-Inferred] `[contested]`
5. **Don't use a satisfaction metric built on stated choices as proof the process works.** Boston's apparent first-choice success (about 80 percent assigned their listed first choice) partly hid strategic reporting. [Roth: CLM-032] `[clean]`
6. **Don't claim stability, optimality, or that an algorithm found the best match.** Stability guarantees apply only to complete submitted rank lists. [Roth: CLM-044; Agent-Inferred: CLM-075] `[does-not-transfer]` for the claim; `[contested]` for the diagnostic question.
7. **Don't copy deferred acceptance, top-trading cycles, kidney chains, or spectrum-auction mechanics into the room.** They need preconditions Tertius lacks. [Roth: CLM-043, 060] `[does-not-transfer]`
8. **Don't treat people as interchangeable units** or standardize them into commodities to reduce congestion. [Roth: CLM-061, 062] `[does-not-transfer]` for commodity-ization.
9. **Don't let opacity breed workarounds.** If people believe the process is opaque or unfair, they route around it. [Roth: CLM-035; Agent-Inferred: CLM-076] `[contested]`
10. **Don't mass-produce "personal" signals** or let volume inflate interest. [Roth: CLM-057, 050] `[clean]`
11. **Don't assume a fix that worked in one setting works in a near-identical one.** [Roth: CLM-016] `[clean]`
12. **Don't import Roth's market-legality or repugnance conclusions** (kidney sales, drugs, prostitution) into Tertius's reasoning. They are out of scope. [Roth: CLM-066, 067] `[does-not-transfer]`

## Anti-patterns (named, recognizable)

| Anti-pattern | Roth case | What it looks like in a room (Agent-Inferred) |
|---|---|---|
| Sooners / jumping the gun | Land Rush, bowls, law clerks | Pairing someone before you know the information that decides fit |
| Exploding offer | Law firms, clerkships, Japan | A proposal that lapses before the person can see their options |
| Safe-but-strategic ranking | Boston | People report a "safe" preference instead of the real one |
| Gray market | NYC high schools | People arrange meetings outside the program because it feels opaque |
| Cheap talk flood | Online dating | Many shallow requests aimed at a few people |
| Forced disclosure | Covisint | Requiring more personal data than people feel safe sharing |
| Reciprocal feedback | eBay | Feedback is kind because the counterpart will see it |
