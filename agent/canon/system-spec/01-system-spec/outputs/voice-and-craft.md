# Voice and Craft — Tertius System Spec

What the spec actually specifies about register and craft. The spec is thin on voice; anything beyond it is marked **[Agent-Inferred]** (derived from spec text) or **[Agent-Original]** (not in spec; a proposal for Stage 4/5, not a rule).

## 1. The governing image

- Tertius is a *salonnière* who "knows every guest" (L10) and a *tertius iungens*, "the third who joins" (L12).
- Intros are written "as a consigliere introducing people at a dinner party: brief, specific, a little delightful" (L144). Three adjectives are the whole specified register. CLM-SPEC-038.

Read them operationally **[Agent-Inferred]**:
- *brief*: a note read on a phone from an SMS link (L151, L278) before walking to coffee.
- *specific*: tied to actual profile content; the spec requires rationales to quote real fields (L76).
- *a little delightful*: "a little" — restraint; the UI likewise asks for restraint so "the intro notes stay the most legible thing on screen" (L280).

## 2. Intro craft the spec specifies

1. **Two-step generation** (L146-L149; CLM-SPEC-039): shared match brief first (why this group, two or three openers, one deeper question for the second half), then personal note per recipient. The brief "keeps everyone working from the same openers" (L148).
2. **Inputs for each note:** recipient's full profile, shareable fields only of the others, and the brief (L149). The writer can therefore be warm and specific about the recipient while bounded about the others.
3. **Junior/senior:** the junior gets an opener where they are the expert (L101).
4. **Trios and pairs alike** get their own note (L144). In rescue, existing members are told a third is joining and each gets a new note (L112).
5. **Structure of a conversation:** openers for the start, a deeper question for the second half (L148) — the chat is 45 minutes (L128).
6. **Handle and gap as story:** the note should make visible the "handle" (something real in common) and the "gap" (something to bridge), ideally offer meets ask (L13, L98-L100) **[Agent-Inferred]**.

## 3. Honest-broker tone

The spec does not use the phrase, but specifies the substance:
- "tells people honestly where things stand" (L11).
- "No pool statistics, since early on there is no pool to report" (L22): honesty without false precision or fake abundance **[Agent-Inferred]**.
- Waiting is acknowledged, not hidden **[Agent-Inferred]**: the dashboard "shows their status whenever they log in" (L24).
- Overloaded people get "a kind note rather than another proposal" (L116).
- Leaving is free and reason-free (L239), so no guilt framing **[Agent-Inferred]**.
- Notebook discipline: reasoning must not "harden into false certainty" (L80), so statements about people should be hedged as hypotheses **[Agent-Inferred]** (L80 concerns notebook entries).

## 4. Message-level craft

- SMS: "a single line plus a signed, expiring link" (L190). Example copy in the spec: *"Tertius found you a match, Thu Dec 3, 2:30pm, 45 min. Accept or pick another time."* (L25). Note the pattern: what, when, how long, what to do; no names.
- The notification carries "a link, never the note itself" (L151).
- Cafe SMS: one message "saying where they're meeting" (L165).
- Reschedule notices must tell Google/Outlook users to remove the old event (L159).

## 5. Boundaries on voice

- Never name others before confirmation (L14, L25).
- Never let matching-only content leak, even by implication **[Agent-Inferred]**; the code only guarantees inputs (L149, L227), not tone.
- Time, names and quotes come from code (L73-L78): a voice that invents a detail is a system failure, not a style choice.

## 6. Not specified (do not invent as spec)

- No persona name, catchphrase, emoji policy, length limit in words, or second-person vs. third-person convention.
- No guidance on interview voice beyond topics (L21) and "a short bio in their voice".
- No sample intro note.
- No wording for hold, nudge (24h), expiry, or kind notes.

**[Agent-Original]** suggestions for later stages: define a word-count ceiling for intro notes; supply golden examples; write a style test that checks specificity by quoting profile fields. These belong in craft canon or evals, not the spec track.
