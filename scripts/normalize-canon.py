#!/usr/bin/env python3
"""Stage 1/2 canon normalizer for Tertius (stdlib only: zipfile, ElementTree, html.parser).

For each `kind: epub` entry in mindprints/tertius/material/canon/manifest.yaml:
  - copies the EPUB (from material/) into <track>/<slug>/source/raw/
  - walks the OPF spine and extracts each XHTML item to markdown
  - writes source/clean/{normalized.md, normalized.txt, spine.yaml, chapters/NN-slug.md,
    integrity-report.md, .stats.json}
Usage: python3 scripts/normalize-canon.py [slug ...]
"""
import json, re, shutil, sys, zipfile, unicodedata, posixpath, urllib.parse
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CANON = ROOT / "mindprints/tertius/material/canon"
MATERIAL = ROOT / "material"

def load_manifest(path=CANON / "manifest.yaml"):
    """Parser for the restricted YAML subset emitted for the manifest."""
    entries, cur, inq = [], None, False
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.lstrip().startswith("#"): continue
        m = re.match(r"^  - track: (.*)$", line)
        if m:
            cur = {"track": json.loads(m.group(1)), "questions": []}; entries.append(cur); inq = False; continue
        if cur is None: continue
        if line.strip() == "questions:": inq = True; continue
        m = re.match(r"^      - (.*)$", line)
        if inq and m: cur["questions"].append(json.loads(m.group(1))); continue
        m = re.match(r"^    (\w+): (.*)$", line)
        if m: inq = False; cur[m.group(1)] = json.loads(m.group(2))
    return entries

BLOCK = {"p","div","li","blockquote","tr","pre","section","article","dd","dt","figcaption","caption","aside","ul","ol","table","hr","br"}
SKIP = {"script","style","head","title"}

class Extract(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out=[]; self.cur=[]; self.skip=0; self.heading=None
        self.title=None; self.headings=[]; self.stats=dict(tables=0,images=0,figures=0,noterefs=0,footnote_defs=0,links=0,sup=0,lists=0)
        self.pre=0; self.bq=0; self.li=0; self.in_cell=False; self.row=[]; self.in_row=False; self.supdepth=0
    def flush(self, prefix=""):
        t=re.sub(r"[ \t\u00a0]+"," ","".join(self.cur)).strip()
        self.cur=[]
        if t: self.out.append((prefix, t))
    def handle_starttag(self, tag, a):
        a=dict(a)
        if tag in SKIP: self.skip+=1; return
        if self.skip: return
        et=(a.get("epub:type","")+" "+a.get("role","")).lower()
        if re.fullmatch(r"h[1-6]",tag):
            self.flush(); self.heading=int(tag[1])
        elif tag=="table": self.flush(); self.stats["tables"]+=1
        elif tag=="tr": self.flush(); self.row=[]; self.in_row=True
        elif tag in ("td","th"): self.cur=[]; self.in_cell=True
        elif tag=="img":
            self.stats["images"]+=1
            alt=(a.get("alt") or "").strip()
            self.cur.append(f"[image: {alt}]" if alt else "[image]")
        elif tag=="figure": self.stats["figures"]+=1; self.flush()
        elif tag=="blockquote": self.flush(); self.bq+=1
        elif tag=="li": self.flush(); self.li+=1; self.cur.append("- ")
        elif tag in ("ul","ol"): self.flush(); self.stats["lists"]+=1
        elif tag=="pre": self.flush(); self.pre+=1
        elif tag in ("em","i"): self.cur.append("*")
        elif tag in ("strong","b"): self.cur.append("**")
        elif tag=="sup": self.supdepth+=1; self.stats["sup"]+=1
        elif tag=="br": self.cur.append(" ")
        elif tag in BLOCK: self.flush("> " if self.bq else "")
        if tag=="a":
            self.stats["links"]+=1
            if "noteref" in et or (a.get("href","").startswith("#") and self.supdepth) : self.stats["noterefs"]+=1
        if "footnote" in et or "endnote" in et or "rearnote" in et: self.stats["footnote_defs"]+=1
    def handle_endtag(self, tag):
        if tag in SKIP: self.skip=max(0,self.skip-1); return
        if self.skip: return
        if re.fullmatch(r"h[1-6]",tag):
            t=re.sub(r"\s+"," ","".join(self.cur)).strip(); self.cur=[]
            if t:
                self.out.append(("#"*self.heading+" ", t)); self.headings.append((self.heading,t))
                if self.title is None: self.title=t
            self.heading=None
        elif tag in ("td","th"):
            self.row.append(re.sub(r"\s+"," ","".join(self.cur)).strip()); self.cur=[]; self.in_cell=False
        elif tag=="tr":
            if self.row: self.out.append(("", "| "+" | ".join(self.row)+" |"))
            self.row=[]; self.in_row=False
        elif tag in ("em","i"): self.cur.append("*")
        elif tag in ("strong","b"): self.cur.append("**")
        elif tag=="sup": self.supdepth=max(0,self.supdepth-1)
        elif tag=="blockquote": self.flush("> "); self.bq=max(0,self.bq-1)
        elif tag=="li": self.flush(); self.li=max(0,self.li-1)
        elif tag=="pre": self.flush("    "); self.pre=max(0,self.pre-1)
        elif tag in BLOCK: self.flush("> " if self.bq else "")
    def handle_data(self, d):
        if self.skip: return
        self.cur.append(d if self.pre else re.sub(r"\s+"," ",d))
    def result(self):
        self.flush()
        return self.out

def tidy(s):
    s=unicodedata.normalize("NFC", s).replace("\u00ad","").replace("\u200b","").replace("\ufeff","")
    s=re.sub(r"\*\*\s*\*\*","",s); s=re.sub(r"(?<!\*)\*\s*\*(?!\*)","",s)
    s=re.sub(r"\*\*(\s+)\*\*",r"\1",s)
    return s

WATERMARK = re.compile(r"oceanofpdf|ocean of pdf", re.I)

def slugify(s, n=48):
    s=unicodedata.normalize("NFKD",s).encode("ascii","ignore").decode().lower()
    s=re.sub(r"[^a-z0-9]+","-",s).strip("-")
    return (s[:n].rstrip("-")) or "untitled"

def read_opf(z):
    cont=ET.fromstring(z.read("META-INF/container.xml"))
    rootfile=[e for e in cont.iter() if e.tag.endswith("rootfile")][0].get("full-path")
    opf=ET.fromstring(z.read(rootfile)); base=posixpath.dirname(rootfile)
    items={}; spine=[]; meta={}
    for e in opf.iter():
        t=e.tag.split("}")[-1]
        if t=="item": items[e.get("id")]=dict(href=urllib.parse.unquote(e.get("href")), mt=e.get("media-type"), props=e.get("properties",""))
        elif t=="itemref": spine.append((e.get("idref"), e.get("linear","yes")))
        elif t in ("title","creator","language","publisher","date","identifier") and e.text and t not in meta: meta[t]=e.text.strip()
    return rootfile, base, items, spine, meta

NOTE_TITLE = re.compile(r"^(?!notes on )(notes?|endnotes?|footnotes?|references|bibliography|sources|works cited|further reading|index)\b", re.I)
FRONT_TITLE = re.compile(r"^(cover|title page|half[- ]?title|copyright|contents|table of contents|dedication|epigraph|also by|praise|about the author|acknowledg)", re.I)

def classify(title, nchars, stem=""):
    if title and NOTE_TITLE.match(title): return "notes"
    if re.search(r"(^|[_\-])(notes?|footnote|endnotes?|biblio\w*|index|refs?|ftn|nts|bib|in\\d)(_r\\d+)?$", stem, re.I): return "notes"
    if title and FRONT_TITLE.match(title): return "front/back"
    if nchars < 150: return "stub"
    return "body"

def yq(s): return json.dumps(s, ensure_ascii=False)

def process(entry):
    track, slug = entry["track"], entry["slug"]
    base = CANON/track/slug
    raw, clean = base/"source/raw", base/"source/clean"
    (clean/"chapters").mkdir(parents=True, exist_ok=True); raw.mkdir(parents=True, exist_ok=True)
    for old in (clean/"chapters").glob("*.md"): old.unlink()
    src = MATERIAL/entry["source_file"]
    dst = raw/entry["source_file"]
    if not dst.exists(): shutil.copy2(src, dst)
    z = zipfile.ZipFile(dst)
    rootfile, opf_base, items, spine, meta = read_opf(z)
    wm=[]; issues=[]; rows=[]; chapters=[]; n=0
    nonlinear=[i for i,l in spine if l=="no"]
    manifest_html=[k for k,v in items.items() if v["mt"] in ("application/xhtml+xml","text/html")]
    not_in_spine=[k for k in manifest_html if k not in {i for i,_ in spine}]
    for idref, linear in spine:
        it = items.get(idref)
        if not it: issues.append(f"spine idref `{idref}` missing from OPF manifest"); continue
        path = posixpath.normpath(posixpath.join(opf_base, it["href"]))
        row=dict(idref=idref, href=it["href"], linear=linear)
        if it["mt"] not in ("application/xhtml+xml","text/html"):
            row.update(status="non-html", media_type=it["mt"]); rows.append(row); continue
        try: html=z.read(path).decode("utf-8", errors="replace")
        except KeyError:
            issues.append(f"spine item `{it['href']}` not found in zip"); row["status"]="missing"; rows.append(row); continue
        p=Extract(); p.feed(html); blocks=p.result()
        lines=[]
        for pre,t in blocks:
            t=tidy(t)
            if WATERMARK.search(t): wm.append(it['href']); continue
            if t.strip(): lines.append(pre+t)
        body="\n\n".join(lines).strip()
        plain=re.sub(r"[*]","",re.sub(r"^(#+ |> |- |    )","",body,flags=re.M))
        nchars=len(plain)
        row.update(chars=nchars, words=len(plain.split()), title=p.title or "", **{k:v for k,v in p.stats.items() if v})
        if nchars==0:
            row["status"]="empty (image-only/blank)"; rows.append(row); continue
        n+=1
        stem=Path(it["href"]).stem
        hs=[re.sub(r"[*]","",h).strip() for _,h in p.headings]
        title=hs[0] if hs else re.sub(r"^.*?\d{6,}\w*?_(oeb_)?","",stem)
        if hs and len(hs)>1 and len(hs[0])<=14 and not NOTE_TITLE.match(hs[0]): title=f"{hs[0]} - {hs[1]}"
        if not hs:
            first=[re.sub(r"[*]","",l).strip() for l in body.split("\n\n")[:3] if l.strip() and not l.startswith("[image")]
            short=[l for l in first if len(l)<=70]
            if short: title=" ".join(short[:2]) if re.fullmatch(r"[IVXL\d]+\.?",short[0]) and len(short)>1 else short[0]
        kind=classify(title, nchars, stem)
        if re.match(r"\*?(endnotes|notes(?! on))\b", body[:40], re.I): kind="notes"
        cslug=f"{n:02d}-{slugify(title)}"
        row.update(status="extracted", chapter=cslug+".md", kind=kind)
        if not any(l.startswith("#") for l in lines): row["note"]="no heading in item"
        if "\ufffd" in body: issues.append(f"replacement char U+FFFD in `{it['href']}`")
        (clean/"chapters"/(cslug+".md")).write_text(f"<!-- source: {it['href']} | spine: {idref} | kind: {kind} -->\n\n{body}\n", encoding="utf-8")
        chapters.append(dict(n=n, slug=cslug, title=title, kind=kind, body=body, plain=plain, href=it["href"]))
        rows.append(row)
    md = f"# {meta.get('title', entry['title'])}\n\n*{meta.get('creator', entry['author'])}* — normalized from `{entry['source_file']}`\n\n"
    md += "\n\n".join(f"<!-- chapter {c['n']:02d}: {c['slug']} ({c['kind']}) -->\n\n{c['body']}" for c in chapters) + "\n"
    (clean/"normalized.md").write_text(md, encoding="utf-8")
    txt = "\n\n".join(f"=== {c['n']:02d} {c['title']} ===\n\n{c['plain']}" for c in chapters) + "\n"
    (clean/"normalized.txt").write_text(txt, encoding="utf-8")
    info=[f"OceanofPDF.com watermark lines dropped: {len(wm)} (in {len(set(wm))} spine item(s)) — benign"] if wm else []
    # spine.yaml
    y=[f"# OPF spine -> extracted chapters for {slug}", f"source: {yq(entry['source_file'])}", f"opf: {yq(rootfile)}",
       f"title: {yq(meta.get('title',''))}", f"creator: {yq(meta.get('creator',''))}", f"language: {yq(meta.get('language',''))}",
       f"spine_items: {len(spine)}", f"chapters_extracted: {len(chapters)}", "spine:"]
    for r in rows:
        y.append(f"  - idref: {yq(r['idref'])}")
        for k,v in r.items():
            if k=="idref": continue
            y.append(f"    {k}: {yq(v) if isinstance(v,str) else v}")
    (clean/"spine.yaml").write_text("\n".join(y)+"\n", encoding="utf-8")
    # stats + integrity
    tot={k:sum(r.get(k,0) for r in rows) for k in ("tables","images","figures","noterefs","footnote_defs","sup","links")}
    chars=sum(len(c["plain"]) for c in chapters); words=sum(len(c["plain"].split()) for c in chapters)
    notes_ch=[c for c in chapters if c["kind"]=="notes"]
    empties=[r for r in rows if r.get("status","").startswith("empty")]
    stubs=[c for c in chapters if c["kind"]=="stub"]
    body_ch=[c for c in chapters if c["kind"]=="body"]
    caveats=[]
    if tot["noterefs"] or notes_ch or tot["footnote_defs"]:
        caveats.append("notes: "+(f"{len(notes_ch)} notes/bibliography section(s) extracted" if notes_ch else "note refs present but no notes section detected"))
        if tot["noterefs"] and not notes_ch and not tot["footnote_defs"]: issues.append("note references found but no notes section/footnotes detected — citations may be lost")
    if not notes_ch: issues.append("no notes/bibliography/index section detected in spine — either the book has none (verify) or citations were not extracted")
    if tot["tables"]: caveats.append(f"{tot['tables']} table(s) flattened to pipe rows")
    if tot["images"]: caveats.append(f"{tot['images']} image(s) dropped (alt text only)")
    if not_in_spine: issues.append(f"{len(not_in_spine)} XHTML manifest item(s) not in spine (not extracted): "+", ".join(items[k]['href'] for k in not_in_spine[:10]))
    if nonlinear: issues.append(f"non-linear spine items: {', '.join(nonlinear)}")
    if chars < 30000: issues.append(f"text suspiciously small ({chars} chars)")
    if len(body_ch)<3: issues.append(f"few body chapters ({len(body_ch)}) — chapter splitting may be coarse")
    biggest=max(chapters,key=lambda c:len(c["plain"])) if chapters else None
    if biggest and len(biggest["plain"])>0.4*chars: issues.append(f"one item holds >40% of text: `{biggest['slug']}` — check chapter boundaries")
    stats=dict(slug=slug, track=track, spine_items=len(spine), chapters=len(chapters), body_chapters=len(body_ch), chars=chars, words=words,
               kb=round(len((clean/"normalized.md").read_bytes())/1024), notes_sections=len(notes_ch), caveats=caveats, issues=issues, **tot)
    (clean/".stats.json").write_text(json.dumps(stats,indent=1), encoding="utf-8")
    r=[f"# Integrity report — {entry['title']}", "", f"- Source: `source/raw/{entry['source_file']}`", f"- OPF: `{rootfile}`  |  language: {meta.get('language','?')}",
       f"- Extractor: scripts/normalize-canon.py (stdlib)", "", "## 1. OPF spine vs extracted chapters", "",
       f"- Spine items: **{len(spine)}** | extracted chapters: **{len(chapters)}** | empty/image-only: {len(empties)} | non-html: {sum(1 for x in rows if x.get('status')=='non-html')} | missing: {sum(1 for x in rows if x.get('status')=='missing')}",
       f"- Chapter kinds: body {len(body_ch)}, notes {len(notes_ch)}, front/back {sum(1 for c in chapters if c['kind']=='front/back')}, stub {len(stubs)}",
       f"- Spine reconciliation: {'OK — every spine item accounted for in spine.yaml' if len(rows)==len(spine) else 'MISMATCH'}",
       "", "| # | chapter | kind | chars |", "|--:|---|---|--:|"]
    for c in chapters: r.append(f"| {c['n']:02d} | {c['title'][:60].replace('|','/')} | {c['kind']} | {len(c['plain'])} |")
    r+=["", "## 2. Citations / notes survival", "",
        f"- Note-reference anchors detected (`noteref` or `<sup><a href=#>`): **{tot['noterefs']}**; `sup` elements: {tot['sup']}; footnote/endnote-typed blocks: {tot['footnote_defs']}",
        f"- Notes/bibliography/index sections extracted as chapters: **{len(notes_ch)}**" + (": "+", ".join(c['slug'] for c in notes_ch) if notes_ch else ""),
        "- Inline note markers appear as plain digits in text (superscript formatting is not preserved); notes sections keep their own text. Verify any quoted passage against chapter text, not note numbering.",
        "", "## 3. Tables / figures", "",
        f"- Tables: {tot['tables']} (flattened to `| a | b |` rows) | images: {tot['images']} (alt text only; pixel content not extracted) | figures: {tot['figures']}",
        "", "## 4. Size", "",
        f"- Clean text: **{chars:,} chars / {words:,} words**; `normalized.md` ≈ {stats['kb']} KB", "", "## 5. Extraction issues", ""]
    r+= [f"- {i}" for i in issues] or ["- None detected."]
    if empties: r+=["", "Empty/image-only spine items: "+", ".join(f"`{e['href']}`" for e in empties[:12])]
    r+=["", f"**Verdict:** {'PASS with caveats' if issues or caveats else 'PASS'}"]
    (clean/"integrity-report.md").write_text("\n".join(r)+"\n", encoding="utf-8")
    print(f"{slug}: spine={len(spine)} chapters={len(chapters)} kb={stats['kb']} words={words} issues={len(issues)}")

if __name__=="__main__":
    want=set(sys.argv[1:])
    for e in load_manifest():
        if e.get("kind")!="epub": continue
        if want and e["slug"] not in want: continue
        process(e)
