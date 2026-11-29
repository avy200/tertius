#!/usr/bin/env python3
"""Write README.md for every manifest entry (stdlib only). Run after normalize-canon.py.
Never touches outputs/ or knowledge/claims/."""
import json, shutil, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import importlib.util
spec = importlib.util.spec_from_file_location("nc", Path(__file__).resolve().parent/"normalize-canon.py")
nc = importlib.util.module_from_spec(spec); spec.loader.exec_module(nc)

ORDER = {"system-spec":1,"matching-and-serendipity":2,"gathering-and-ritual":3,"conversation-and-status":4}

def main():
    entries = nc.load_manifest()
    for idx, e in enumerate(entries, 1):
        base = nc.CANON/e["track"]/e["slug"]
        base.mkdir(parents=True, exist_ok=True)
        L = [f"# {e['title']}", "",
             f"- **Author:** {e['author']}",
             f"- **Track:** `{e['track']}` (distill track {ORDER[e['track']]} of 4) — entry `{e['slug']}` (global distill position {idx} of {len(entries)})",
             f"- **Kind:** {e['kind']}"]
        if e["kind"] == "epub":
            st_path = base/"source/clean/.stats.json"
            st = json.loads(st_path.read_text()) if st_path.exists() else None
            L.append(f"- **Raw source:** `source/raw/{e['source_file']}`")
            L += ["", "## Normalized text (Stage 2)", ""]
            if st:
                L += [f"- Clean text: **{st['words']:,} words** (~{st['chars']:,} chars); `source/clean/normalized.md` ≈ {st['kb']} KB",
                      f"- Spine items: {st['spine_items']} → chapters extracted: **{st['chapters']}** ({st['body_chapters']} body, {st['notes_sections']} notes/bibliography/index)",
                      f"- Tables: {st['tables']} · images: {st['images']} · note-ref anchors: {st['noterefs']}",
                      "", "Layout under `source/clean/`:", "",
                      "| File | Purpose |", "|---|---|",
                      "| `normalized.md` | Whole book as markdown with `<!-- chapter NN -->` markers |",
                      "| `normalized.txt` | Plain-text version (no markup) |",
                      "| `spine.yaml` | OPF spine → chapter mapping and per-item stats |",
                      "| `chapters/NN-slug.md` | One file per extracted spine item (cite as chapter file + heading) |",
                      "| `integrity-report.md` | Spine/notes/table/size checks and extraction caveats |",
                      "", "### Integrity caveats", ""]
                L += [f"- {c}" for c in st["caveats"]] + [f"- ISSUE: {i}" for i in st["issues"]]
                if not st["caveats"] and not st["issues"]: L.append("- None.")
                L.append("- See `source/clean/integrity-report.md` for detail.")
            else:
                L.append("- (not yet normalized — run `python3 scripts/normalize-canon.py`)")
        else:
            src = nc.MATERIAL/e["source_file"]
            L.append(f"- **Source:** `material/{e['source_file']}` (repo-relative; copied to `source/raw/`)")
            if src.exists():
                (base/"source/raw").mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, base/"source/raw"/e["source_file"])
            L += ["", "## Normalization", "", "Markdown spec — no EPUB extraction. Quote/locate directly from the raw file by section heading.",
                  "`outputs/` and `knowledge/claims/` belong to spec-distiller; the normalizer does not write there."]
        if e.get("notes"):
            L += ["", "## Ingest notes", "", f"> {e['notes']}"]
        L += ["", "## Brief (questions only)", "",
              "Distill by answering from this source alone; do not import conclusions from other canon at Stage 3.", ""]
        L += [f"{n}. {q}" for n, q in enumerate(e["questions"], 1)]
        L += ["", "## Rules in force", "",
              "- Quote law: every load-bearing quote verified against `source/clean/` with chapter/section locator; otherwise paraphrase.",
              "- Preserve author-contested points; record cross-source tensions for Stage 4 only.",
              "- Apply local transfer marks from `docs/MINDPRINT-PROCESS.md` §3."]
        (base/"README.md").write_text("\n".join(L)+"\n", encoding="utf-8")
        print("wrote", base/"README.md")

if __name__ == "__main__": main()
