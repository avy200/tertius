# Integrity report — Who Gets What — and Why

- Source: `source/raw/_OceanofPDF.com_Who_Gets_What_--_and_Why_-_Alvin_E_Roth.epub`
- OPF: `OPS/content.opf`  |  language: en
- Extractor: scripts/normalize-canon.py (stdlib)

## 1. OPF spine vs extracted chapters

- Spine items: **24** | extracted chapters: **24** | empty/image-only: 0 | non-html: 0 | missing: 0
- Chapter kinds: body 12, notes 2, front/back 4, stub 6
- Spine reconciliation: OK — every spine item accounted for in spine.yaml

| # | chapter | kind | chars |
|--:|---|---|--:|
| 01 | titlepage | stub | 16 |
| 02 | Contents | front/back | 646 |
| 03 | Copyright © 2015 by Alvin E. Roth | front/back | 507 |
| 04 | To Ben and Aaron, Emilie, and Ted | stub | 33 |
| 05 | Acknowledgments | front/back | 905 |
| 06 | MARKETS ARE EVERYWHERE | stub | 30 |
| 07 | Introduction: Every Market Tells a Story | body | 22973 |
| 08 | Markets for Breakfast and Through the Day | body | 25912 |
| 09 | Lifesaving Exchanges | body | 49008 |
| 10 | THWARTED DESIRES: HOW MARKETPLACES FAIL | stub | 48 |
| 11 | Too Soon | body | 46887 |
| 12 | Too Fast: The Greed for Speed | body | 37256 |
| 13 | Congestion: Why Thicker Needs to Be Quicker | body | 23019 |
| 14 | Too Risky: Trust, Safety, and Simplicity | body | 34629 |
| 15 | DESIGN INVENTIONS TO MAKE MARKETS SMARTER, THICKER, AND FAST | stub | 72 |
| 16 | The Match: Strong Medicine for New Doctors | body | 37069 |
| 17 | Back to School | body | 28620 |
| 18 | Signaling | body | 49134 |
| 19 | FORBIDDEN MARKETS AND FREE MARKETS | stub | 43 |
| 20 | Repugnant, Forbidden . . . and Designed | body | 39895 |
| 21 | Free Markets and Market Design | body | 27041 |
| 22 | Notes | notes | 38307 |
| 23 | Index | notes | 22655 |
| 24 | About the Author | front/back | 263 |

## 2. Citations / notes survival

- Note-reference anchors detected (`noteref` or `<sup><a href=#>`): **0**; `sup` elements: 0; footnote/endnote-typed blocks: 0
- Notes/bibliography/index sections extracted as chapters: **2**: 22-notes, 23-index
- Inline note markers appear as plain digits in text (superscript formatting is not preserved); notes sections keep their own text. Verify any quoted passage against chapter text, not note numbering.

## 3. Tables / figures

- Tables: 0 (flattened to `| a | b |` rows) | images: 2 (alt text only; pixel content not extracted) | figures: 0

## 4. Size

- Clean text: **484,968 chars / 80,708 words**; `normalized.md` ≈ 482 KB

## 5. Extraction issues

- 1 XHTML manifest item(s) not in spine (not extracted): toc.xhtml

**Verdict:** PASS with caveats
