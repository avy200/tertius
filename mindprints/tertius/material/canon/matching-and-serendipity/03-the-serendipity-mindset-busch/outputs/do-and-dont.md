# Do and Don't — Busch, *The Serendipity Mindset*

Operational rules for Tertius derived from Christian Busch's *The Serendipity Mindset* (2020).
- **[Busch]** = directly supported by the text (`Author-Explicit` / `Author-Consistent`, with claim IDs `CLM-BUSCH-###`).
- **[Agent-Inferred]** = Tertius operational implication (`CLM-BUSCH-065..072`). Where a rule touches code-owned invariants or policy, the system spec wins.

---

## DO

1. **Elicit multiple distinct hooks per person, not a single role label.** `[Agent-Inferred: CLM-BUSCH-065]` Basis: Oli Barrett's multi-hook answer (passion, work, curiosity, hobby) expands the opportunity space for others to connect dots, whereas a single job description shrinks it `[Busch: CLM-BUSCH-022, 023]`.
2. **Ask experience-, motivation-, and challenge-centered questions rather than factual small talk.** Shift away from "What do you do?" or "Where are you from?" toward what someone is excited about, what made them want to do something, or what challenge they are working through `[Busch: CLM-BUSCH-024, 025, 041, 042, 043]` → `[Agent-Inferred: CLM-BUSCH-065, 068]`.
3. **Listen across the room for third-party overlaps.** While interviewing or reading one person's profile, actively map what they say onto another colleague's passion, problem, or ask `[Busch: CLM-BUSCH-029, 047]`.
4. **Pair difference with a concrete common denominator ("glue").** `[Agent-Inferred: CLM-BUSCH-066]` Basis: diversity alone fails to generate serendipity without shared glue that gives people trust and incentive to exchange ideas `[Busch: CLM-BUSCH-034, 035, 059]`.
5. **Introduce peers through shared underlying curiosities or passions rather than job titles.** Interest-based introductions focus the chat on common ground and minimize status differences `[Busch: CLM-BUSCH-030]` → `[Agent-Inferred: CLM-BUSCH-067]`.
6. **Use low-threat, anti-networking framing.** Frame coffee chats as low-stakes mutual curiosity and informal advice-seeking (not transactional pitches or "networking"), and use a brief warm justification when an angle feels unexpected `[Busch: CLM-BUSCH-028, 037, 048]` → `[Agent-Inferred: CLM-BUSCH-068]`.
7. **Keep structure light and leave room for surprise.** Prepare high-trust conditions and concrete openers, then get out of the way; over-engineering serendipity produces the opposite effect `[Busch: CLM-BUSCH-049, 050, 051]` → `[Agent-Inferred: CLM-BUSCH-069]`.
8. **Respect restorative niches and execution-phase focus.** Protect introverts, "closet introverts," in-demand givers, and colleagues in focused delivery mode from proposal overload; treat shrinking availability as a legitimate boundary `[Busch: CLM-BUSCH-019, 056, 057]` → `[Agent-Inferred: CLM-BUSCH-070]`.
9. **Account for incubation lags and evaluation bias in notebook updates.** `[Agent-Inferred: CLM-BUSCH-071]` Basis: serendipitous value often emerges after a lag, and survivor/outcome bias distorts lessons drawn from single extreme outcomes `[Busch: CLM-BUSCH-007, 061]`.
10. **Watch for power distance and safety in asymmetric pairings.** High power distance inhibits crossing hierarchy, and open-ended conversational ambiguity can mask inappropriate agendas; keep framing peer-level, clear, and safe `[Busch: CLM-BUSCH-054, 055]` → `[Agent-Inferred: CLM-BUSCH-067, 072]`.
11. **Avoid overly narrow filtering when shortlisting.** Rigid personalization traps people in filter bubbles and cuts off unexpected cross-perspective encounters `[Busch: CLM-BUSCH-058]`.
12. **Use candid, low-blame prompts when asking for feedback or reflection.** Psychological safety means directness about what worked and what did not — not forced niceness `[Busch: CLM-BUSCH-046, 062]`.

## DON'T

1. **Don't open interviews or introductions with "What do you do?" or org-chart role summaries.** That puts people in a narrow box and invites monotonous answers `[Busch: CLM-BUSCH-024, 030]`.
2. **Don't use transactional "networking" language or pitch-style framing.** Focusing explicitly on making connections attracts agenda-driven behavior and erodes trust `[Busch: CLM-BUSCH-037, 048]`.
3. **Don't over-engineer, over-script, or promise serendipitous breakthroughs.** By definition, serendipitous outcomes cannot be programmed, and striving too hard triggers the optimizer dilemma and FOMS `[Busch: CLM-BUSCH-049, 050, 051]` → `[Agent-Inferred: CLM-BUSCH-069]`.
4. **Don't pair people on diversity alone with zero shared hook.** Proximity and difference without a common denominator fail to build trust `[Busch: CLM-BUSCH-034]`.
5. **Don't trap people in their existing cluster or filter bubble.** Over-embeddedness in homogeneous groups suppresses anomalies and blocks serendipity `[Busch: CLM-BUSCH-058, 059]`.
6. **Don't overload willing "givers" or interrupt people in deep execution mode.** Unbounded generosity causes burnout, and untimely openness backfires as distraction `[Busch: CLM-BUSCH-019, 056, 057]` → `[Agent-Inferred: CLM-BUSCH-070]`.
7. **Don't confuse one person's excitement with two-sided value.** Serendipity is in the eye of the beholder; a great encounter for one participant can be bad luck or wasted time for the other `[Busch: CLM-BUSCH-053]`.
8. **Don't mistake Busch's "whole self" or vulnerability framing for clinical or therapeutic probing.** `[Agent-Inferred: CLM-BUSCH-072]` Basis: Busch recommends succinct, constructive sharing (`CLM-BUSCH-026`), not oversharing or therapy; workplace chats require privacy and clear boundaries.
9. **Don't blame individuals for low serendipity or ignore structural advantage.** Base serendipity potential varies sharply with status, power, and background (Matthew Effect) `[Busch: CLM-BUSCH-008, 060]`.
10. **Don't overfit notebook hypotheses to a single lucky or flat encounter.** Post-rationalization, survivor bias, and outcome bias turn noise into rigid false rules `[Busch: CLM-BUSCH-009, 061]` → `[Agent-Inferred: CLM-BUSCH-071]`.
11. **Don't cite Busch's Chapter 4 "Good Energy" / quantum-entanglement / karma anecdotes as mechanism.** Busch himself flags them as scientifically scarce and anecdotal `[Busch: CLM-BUSCH-064]`.

## Anti-patterns (named)

| Anti-pattern | Busch source | What it looks like in Tertius (`Agent-Inferred`) |
|---|---|---|
| Role-box opener | `09-chapter-3:L287` | Profiling or introducing someone solely by title and department |
| Agenda-driven "networking" | `13-chapter-7:L109` | Framing a coffee chat as career leverage, pitching, or quid-pro-quo |
| Over-engineered serendipity / FOMS | `13-chapter-7:L117`, `16-chapter-10:L25` | Over-scripting a 45-minute chat or pressuring frequent matches for fear of missing out |
| Diversity without glue | `13-chapter-7:L89` | Pairing two maximally distant colleagues with no concrete handle or shared curiosity |
| Filter-bubble matching | `12-chapter-6:L333`, `11-chapter-5:L229` | Matching only near-identical peers inside the same homogeneous cluster |
| Giver burnout | `10-chapter-4:L181` | Repeatedly routing requests to the same generous, popular colleagues |
| Zemblanity loop | `13-chapter-7:L147` | Compounding bad/awkward matches that make people distrust and avoid the program |
| Survivor-bias rule-making | `15-chapter-9:L43, L63` | Turning one unusually lucky chat into a permanent matching rule in the notebook |
