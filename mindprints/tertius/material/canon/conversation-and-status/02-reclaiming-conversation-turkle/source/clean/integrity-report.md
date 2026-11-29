# Integrity report — Reclaiming Conversation

- Source: `source/raw/_OceanofPDF.com_Reclaiming_Conversation_-_Sherry_Turkle.epub`
- OPF: `OEBPS/content.opf`  |  language: en-US
- Extractor: scripts/normalize-canon.py (stdlib)

## 1. OPF spine vs extracted chapters

- Spine items: **30** | extracted chapters: **30** | empty/image-only: 0 | non-html: 0 | missing: 0
- Chapter kinds: body 15, notes 2, front/back 4, stub 9
- Spine reconciliation: OK — every spine item accounted for in spine.yaml

| # | chapter | kind | chars |
|--:|---|---|--:|
| 01 | CoverImage | front/back | 42 |
| 02 | ALSO BY SHERRY TURKLE | front/back | 229 |
| 03 | EPUB-1 | stub | 7 |
| 04 | PENGUIN PRESS | body | 684 |
| 05 | To Rebecca, Kelly, and Emily, | stub | 82 |
| 06 | Contents | front/back | 510 |
| 07 | We had talk enough, but no conversation. | stub | 77 |
| 08 | The Case for Conversation | stub | 25 |
| 09 | The Empathy Diaries | body | 30304 |
| 10 | The Flight from Conversation | body | 79868 |
| 11 | One Chair | stub | 9 |
| 12 | Solitude - The Virtues of Solitude | body | 38098 |
| 13 | Self-Reflection | body | 42960 |
| 14 | Two Chairs | stub | 10 |
| 15 | Family - Families 2.0: The Work of Family Conversations | body | 71548 |
| 16 | Friendship - The March of Generations with Their Generations | body | 80009 |
| 17 | Romance - The NOTHING Gambit | body | 59741 |
| 18 | Three Chairs | stub | 12 |
| 19 | Education - The Myth of Multitasking | body | 80476 |
| 20 | Work - A Day in the Life | body | 85736 |
| 21 | The Path Forward | stub | 16 |
| 22 | The Public Square | body | 48527 |
| 23 | The Nick of Time | body | 36082 |
| 24 | A Fourth Chair? | stub | 15 |
| 25 | The End of Forgetting | body | 52371 |
| 26 | Acknowledgments | front/back | 4125 |
| 27 | Notes | notes | 148534 |
| 28 | Index | notes | 38115 |
| 29 | EPUB-7_fn1 | body | 299 |
| 30 | Looking for more? | body | 154 |

## 2. Citations / notes survival

- Note-reference anchors detected (`noteref` or `<sup><a href=#>`): **0**; `sup` elements: 0; footnote/endnote-typed blocks: 0
- Notes/bibliography/index sections extracted as chapters: **2**: 27-notes, 28-index
- Inline note markers appear as plain digits in text (superscript formatting is not preserved); notes sections keep their own text. Verify any quoted passage against chapter text, not note numbering.

## 3. Tables / figures

- Tables: 0 (flattened to `| a | b |` rows) | images: 4 (alt text only; pixel content not extracted) | figures: 0

## 4. Size

- Clean text: **898,665 chars / 150,419 words**; `normalized.md` ≈ 897 KB

## 5. Extraction issues

- 1 XHTML manifest item(s) not in spine (not extracted): navDoc.xhtml
- non-linear spine items: x9781101617397_EPUB-7_fn1

**Verdict:** PASS with caveats
