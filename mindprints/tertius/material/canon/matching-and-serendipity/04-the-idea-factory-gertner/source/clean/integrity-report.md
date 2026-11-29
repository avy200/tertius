# Integrity report — The Idea Factory

- Source: `source/raw/_OceanofPDF.com_The_Idea_Factory_-_Jon_Gertner.epub`
- OPF: `OPS/package.opf`  |  language: en-US
- Extractor: scripts/normalize-canon.py (stdlib)

## 1. OPF spine vs extracted chapters

- Spine items: **36** | extracted chapters: **36** | empty/image-only: 0 | non-html: 0 | missing: 0
- Chapter kinds: body 24, notes 3, front/back 3, stub 6
- Spine reconciliation: OK — every spine item accounted for in spine.yaml

| # | chapter | kind | chars |
|--:|---|---|--:|
| 01 | cover | front/back | 94 |
| 02 | The | stub | 18 |
| 03 | The | stub | 120 |
| 04 | THE PENGUIN PRESS | body | 2436 |
| 05 | For Liz, Emmy, and Ben | stub | 22 |
| 06 | CONTENTS | front/back | 550 |
| 07 | Where is the knowledge we have lost in information? | stub | 75 |
| 08 | Introduction - WICKED PROBLEMS | body | 8864 |
| 09 | Part 1 | stub | 6 |
| 10 | One - OIL DROPS | body | 34092 |
| 11 | Two - WEST TO EAST | body | 34350 |
| 12 | Three - SYSTEM | body | 38807 |
| 13 | Four - WAR | body | 35157 |
| 14 | Five - SOLID STATE | body | 36038 |
| 15 | Six - HOUSE OF MAGIC | body | 50954 |
| 16 | Seven - THE INFORMATIONIST | body | 46110 |
| 17 | Eight - MAN AND MACHINE | body | 26423 |
| 18 | Nine - FORMULA | body | 29687 |
| 19 | Ten - SILICON | body | 26681 |
| 20 | Eleven - EMPIRE | body | 25231 |
| 21 | Part 2 | stub | 6 |
| 22 | Twelve - AN INSTIGATOR | body | 33254 |
| 23 | Thirteen - ON CRAWFORD HILL | body | 50555 |
| 24 | Fourteen - FUTURES, REAL AND IMAGINED | body | 48886 |
| 25 | Fifteen - MISTAKES | body | 35098 |
| 26 | Sixteen - COMPETITION | body | 39631 |
| 27 | Seventeen - APART | body | 44198 |
| 28 | Eighteen - AFTERLIVES | body | 57687 |
| 29 | Nineteen - INHERITANCE | body | 18927 |
| 30 | Twenty - ECHOES | body | 47471 |
| 31 | Acknowledgments | front/back | 8729 |
| 32 | INTRODUCTION: WICKED PROBLEMS | notes | 118386 |
| 33 | INTERVIEWS - SELECTED ORAL HISTORIES | body | 12078 |
| 34 | Selected Bibliography | notes | 11478 |
| 35 | Index | notes | 25190 |
| 36 | insert | body | 8004 |

## 2. Citations / notes survival

- Note-reference anchors detected (`noteref` or `<sup><a href=#>`): **0**; `sup` elements: 609; footnote/endnote-typed blocks: 0
- Notes/bibliography/index sections extracted as chapters: **3**: 32-introduction-wicked-problems, 34-selected-bibliography, 35-index
- Inline note markers appear as plain digits in text (superscript formatting is not preserved); notes sections keep their own text. Verify any quoted passage against chapter text, not note numbering.

## 3. Tables / figures

- Tables: 0 (flattened to `| a | b |` rows) | images: 33 (alt text only; pixel content not extracted) | figures: 0

## 4. Size

- Clean text: **955,293 chars / 154,859 words**; `normalized.md` ≈ 951 KB

## 5. Extraction issues

- non-linear spine items: cover

**Verdict:** PASS with caveats
