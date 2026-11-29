#!/usr/bin/env python3
"""Verify sequential IDs and exact chapter:Lnn verbatim quotes for Holleman claims (stdlib only)."""
import re
import sys
from pathlib import Path

REPO = Path("/Users/andrewyakovlev/dev/tertius")
CLAIMS_PATH = REPO / "mindprints/tertius/knowledge/claims/03-the-six-conversations-holleman.yaml"
CHAPTERS_DIR = REPO / "mindprints/tertius/material/canon/conversation-and-status/03-the-six-conversations-holleman/source/clean/chapters"

def parse_claims(text: str):
    claims = []
    cur = None
    for raw in text.splitlines():
        line = raw.rstrip()
        if re.match(r"^\s*-\s+claim_id:\s*(.+)$", line):
            if cur is not None:
                claims.append(cur)
            cur = {"claim_id": re.match(r"^\s*-\s+claim_id:\s*(.+)$", line).group(1).strip()}
        elif cur is not None:
            m = re.match(r"^\s+([a-z_]+):\s*(.*)$", line)
            if m:
                k, v = m.group(1), m.group(2).strip()
                if v == "null":
                    v = None
                elif len(v) >= 2 and v[0] == '"' and v[-1] == '"':
                    # unescape YAML double-quoted string
                    v = v[1:-1].replace('\\"', '"').replace("\\\\", "\\")
                cur[k] = v
    if cur is not None:
        claims.append(cur)
    return claims

def main():
    claims = parse_claims(CLAIMS_PATH.read_text(encoding="utf-8"))
    errors = []
    seen_ids = set()
    for idx, c in enumerate(claims, 1):
        cid = c["claim_id"]
        expected_id = f"CLM-HOLLEMAN-{idx:03d}"
        if cid != expected_id:
            errors.append(f"ID mismatch: got {cid}, expected {expected_id}")
        if cid in seen_ids:
            errors.append(f"Duplicate ID: {cid}")
        seen_ids.add(cid)

        loc = c.get("locator", "")
        m = re.match(r"^([^:]+\.md):L(\d+)$", loc)
        if not m:
            errors.append(f"{cid}: locator '{loc}' does not match chapter.md:Lnn")
            continue
        fname, lineno = m.group(1), int(m.group(2))
        fpath = CHAPTERS_DIR / fname
        if not fpath.exists():
            errors.append(f"{cid}: chapter file not found: {fpath}")
            continue
        lines = fpath.read_text(encoding="utf-8").splitlines()
        if lineno < 1 or lineno > len(lines):
            errors.append(f"{cid}: line {lineno} out of range (1..{len(lines)}) in {fname}")
            continue

        q = c.get("quote")
        if q is not None:
            line_text = lines[lineno - 1]
            if q not in line_text:
                errors.append(f"{cid}: quote NOT verbatim on {loc}\n  QUOTE: {q!r}\n  LINE:  {line_text!r}")

    if errors:
        print(f"FAILED with {len(errors)} error(s):")
        for e in errors:
            print(" -", e)
        sys.exit(1)
    else:
        quoted = sum(1 for c in claims if c.get("quote") is not None)
        print(f"OK: {len(claims)} claims verified ({quoted} verbatim quotes exact-matched at chapter:Lnn).")

if __name__ == "__main__":
    main()
