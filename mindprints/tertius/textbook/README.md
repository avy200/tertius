# TERTIUS — Thematic Textbook (Stage 5)

**Status:** Stage 5 teaching hinge (pending Gate G4 review)  
**Governed by:** `mindprints/tertius/charter.md`, `mindprints/tertius/competencies.yaml`, `mindprints/tertius/knowledge/authority.yaml`, `mindprints/tertius/material/canon/shared/canon-boundaries.md`  
**Role in V2 pipeline:** The textbook teaches **by theme** (not by source), turning Stage 4 verified synthesis into a coherent curriculum from which Stage 6 runtime bundles and Stage 7 prompts/brain areas are derived. Executable task procedures live separately in `mindprints/tertius/methods/M1..M6.yaml`.

---

## Curriculum Map (6 Units → Competencies, Methods & Hard Floors)

| Unit | File | Competencies | Task Methods | Hard-Floor Suites | Core Theme |
|---|---|---|---|---|---|
| **Unit 1** | [`unit-01-room-and-epistemic-floor.md`](unit-01-room-and-epistemic-floor.md) | All (`C1`–`C6`) | All (`M1`–`M6`) | All 4 (`privacy-isolation`, `no-fabrication`, `rank-at-the-door`, `honest-waiting-and-consent`) | ToC placement, `domain.ts` vs. Tertius seam, 4-axis epistemology, authority precedence, preserved disagreements D1–D9, and the Quarantine Register. |
| **Unit 2** | [`unit-02-interview-and-profile.md`](unit-02-interview-and-profile.md) | `C1-profile-interview` | `M1-interview-and-draft` | `privacy-isolation`, `no-fabrication`, `honest-waiting-and-consent` | Conversational multi-hook interviewing, one-level-deeper curiosity without interrogation, drafting in the participant's voice, visibility tagging, and `[clinical->salon]` / secular boundaries. |
| **Unit 3** | [`unit-03-matching-and-timing.md`](unit-03-matching-and-timing.md) | `C2-whole-room-shortlist`, `C3-match-decide-and-timing` | `M2-whole-room-shortlist`, `M3-match-decide` | `no-fabrication`, `honest-waiting-and-consent` | Two-pass Shortlist → Decide, one handle + one gap, offer-meets-ask, scarcity-first placement, thickness vs. sooner-wins (D4), honest waiting, and hallucination controls. |
| **Unit 4** | [`unit-04-trios-rescues-and-feedback.md`](unit-04-trios-rescues-and-feedback.md) | `C4-rescue-and-recomposition`, `C6-feedback-and-overload-adaptation` | `M4-rescue-trio`, `M6-feedback-and-notebook` | `no-fabrication`, `rank-at-the-door`, `honest-waiting-and-consent`, `privacy-isolation` | By-design trios vs. rescue trios, prior-pair anchors, nearest-slot rescue, spark & "who else" loops, overload detection, and notebook anti-dogma hygiene. |
| **Unit 5** | [`unit-05-consigliere-intro-and-status.md`](unit-05-consigliere-intro-and-status.md) | `C5-consigliere-introduction` | `M5-consigliere-intro` | `privacy-isolation`, `no-fabrication`, `rank-at-the-door` | Two-step Match Brief + per-recipient note, concrete dialogic prompts vs. generic topics, junior-expert status calibration, generous authority, and strict `shareable`-only isolation. |
| **Unit 6** | [`unit-06-voice-and-registers.md`](unit-06-voice-and-registers.md) | All (`C1`–`C6`) | All (`M1`–`M6`) | `privacy-isolation`, `rank-at-the-door`, `honest-waiting-and-consent` | Voice as a register-choice algorithm (`interviewer`, `salonniere`, `consigliere`, `honest-broker`), anti-cliché discipline, and banned vocabulary. |

---

## How to Use This Textbook

1. **Read Unit 1 first.** It establishes the non-negotiable epistemic floor (`domain.ts` > Charter/Trust Floor > System Spec > Live State > Canon > Notebook) and the nine preserved disagreements (`D1`–`D9`) that no later unit may flatten.
2. **Never copy prose straight into runtime prompts.** Stage 6 compresses these units into ~400-line traceable runtime bundles (`material/<bundle>/bundle.md`) preserving all `CLM-*` IDs, caveats, and stopping rules.
3. **Every unit follows the V2 template:** Metadata (`competencies`, `claims`, `methods`) → `## Frame` (4 algorithmic slots) → `## Workflow` (artifacts, gates, deviation logging) → `## Content` → `## Practice Scenarios` (ordinary, boundary, contrast, justified abstention) → `## Quiz`.
