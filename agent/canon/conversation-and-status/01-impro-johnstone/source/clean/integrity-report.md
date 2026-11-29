# Integrity report — Impro

- Source: `source/raw/_OceanofPDF.com_Impro_-_Keith_Johnstone.epub`
- OPF: `OEBPS/9780713687019.opf`  |  language: en
- Extractor: scripts/normalize-canon.py (stdlib)

## 1. OPF spine vs extracted chapters

- Spine items: **13** | extracted chapters: **13** | empty/image-only: 0 | non-html: 0 | missing: 0
- Chapter kinds: body 10, notes 0, front/back 1, stub 2
- Spine reconciliation: OK — every spine item accounted for in spine.yaml

| # | chapter | kind | chars |
|--:|---|---|--:|
| 01 | 00_Cover_Page | stub | 14 |
| 02 | 03_Title_Page | stub | 7 |
| 03 | Contents | front/back | 106 |
| 04 | A selection of books in this series | body | 733 |
| 05 | Impro | body | 1718 |
| 06 | Introduction | body | 6835 |
| 07 | Notes on Myself | body | 50958 |
| 08 | Status | body | 98557 |
| 09 | Spontaneity | body | 74181 |
| 10 | Narrative Skills | body | 74035 |
| 11 | Masks and Trance | body | 163287 |
| 12 | Appendix | body | 4975 |
| 13 | Bloomsbury Methuen Drama | body | 1506 |

## 2. Citations / notes survival

- Note-reference anchors detected (`noteref` or `<sup><a href=#>`): **0**; `sup` elements: 19; footnote/endnote-typed blocks: 0
- Notes/bibliography/index sections extracted as chapters: **0**
- Inline note markers appear as plain digits in text (superscript formatting is not preserved); notes sections keep their own text. Verify any quoted passage against chapter text, not note numbering.

## 3. Tables / figures

- Tables: 10 (flattened to `| a | b |` rows) | images: 2 (alt text only; pixel content not extracted) | figures: 0

## 4. Size

- Clean text: **476,912 chars / 84,914 words**; `normalized.md` ≈ 480 KB

## 5. Extraction issues

- no notes/bibliography/index section detected in spine — either the book has none (verify) or citations were not extracted
- 1 XHTML manifest item(s) not in spine (not extracted): nav.xhtml

**Verdict:** PASS with caveats
