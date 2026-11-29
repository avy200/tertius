# Integrity report — The Art of Gathering

- Source: `source/raw/_OceanofPDF.com_The_Art_of_Gathering_-_Priya_Parker.epub`
- OPF: `OEBPS/content.opf`  |  language: en-US
- Extractor: scripts/normalize-canon.py (stdlib)

## 1. OPF spine vs extracted chapters

- Spine items: **18** | extracted chapters: **18** | empty/image-only: 0 | non-html: 0 | missing: 0
- Chapter kinds: body 11, notes 2, front/back 2, stub 3
- Spine reconciliation: OK — every spine item accounted for in spine.yaml

| # | chapter | kind | chars |
|--:|---|---|--:|
| 01 | 01_Cover | stub | 39 |
| 02 | 02_Title_Page | stub | 131 |
| 03 | RIVERHEAD BOOKS | body | 1194 |
| 04 | 04_Dedication | stub | 71 |
| 05 | Contents | front/back | 378 |
| 06 | Introduction | body | 10213 |
| 07 | One - Decide Why You’re Really Gathering | body | 56331 |
| 08 | Two - Close Doors | body | 59543 |
| 09 | Three - Don’t Be a Chill Host | body | 65194 |
| 10 | Four - Create a Temporary Alternative World | body | 57265 |
| 11 | Five - Never Start a Funeral with Logistics | body | 79372 |
| 12 | Six - Keep Your Best Self Out of My Gathering | body | 53840 |
| 13 | Seven - Cause Good Controversy | body | 34248 |
| 14 | Eight - Accept That There Is an End | body | 61237 |
| 15 | Notes | notes | 25291 |
| 16 | Index | notes | 21464 |
| 17 | About the Author | front/back | 679 |
| 18 | your reading list? | body | 242 |

## 2. Citations / notes survival

- Note-reference anchors detected (`noteref` or `<sup><a href=#>`): **0**; `sup` elements: 0; footnote/endnote-typed blocks: 0
- Notes/bibliography/index sections extracted as chapters: **2**: 15-notes, 16-index
- Inline note markers appear as plain digits in text (superscript formatting is not preserved); notes sections keep their own text. Verify any quoted passage against chapter text, not note numbering.

## 3. Tables / figures

- Tables: 2 (flattened to `| a | b |` rows) | images: 9 (alt text only; pixel content not extracted) | figures: 0

## 4. Size

- Clean text: **526,732 chars / 89,150 words**; `normalized.md` ≈ 523 KB

## 5. Extraction issues

- 1 XHTML manifest item(s) not in spine (not extracted): navDoc.xhtml

**Verdict:** PASS with caveats
