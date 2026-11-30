#!/usr/bin/env python3
"""Stage 8A Mindprint Compiler & Knowledge Linter for Tertius (Python 3 stdlib only).

Reads agent/config.yaml, runs Gate G5 mechanical checks, compiles:
  - agent/compiled/system-prompt.md
  - agent/compiled/bundles/<track>.md
  - agent/compiled/compile-manifest.json

Usage:
  python3 scripts/compile-mindprint.py              # lint + compile + write manifest
  python3 scripts/compile-mindprint.py --lint-only  # run Gate G5 checks without writing compiled/
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MINDPRINT_DIR = ROOT / "agent"
CONFIG_PATH = MINDPRINT_DIR / "config.yaml"
COMPILED_DIR = MINDPRINT_DIR / "compiled"
BYTE_CAP = 100_000
LIVE_STATE_CLAIMS = {"CLM-SPEC-043"}

HYGIENE_RE = re.compile(r"\b(TODO|FIXME|HACK|PLACEHOLDER)\b|XXX:")
CLM_RE = re.compile(r"\bCLM-[A-Z]+-\d{3}\b")
LIVE_EXCLUSION_RE = re.compile(
    r"(live-state|not canon|live_state_excluded|exclud|quarantin|never bake|never hardcode|"
    r"do not hardcode|do not cite|refus|forbid|seed file|non-canon|don't|bad:)",
    re.IGNORECASE,
)
BANNED_EXEMPT_LINE_RE = re.compile(
    r"(don't|do not|bad:|wrong:|refuse:|banned|avoid|never say|never write|anti-pattern|"
    r"anti-cliché|anti-cliche|slop|instead of|replace|forbid|❌|\bno:\b)",
    re.IGNORECASE,
)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    return sha256_bytes(path.read_bytes())


def parse_config(path: Path) -> dict:
    """Parse the restricted YAML structure of agent/config.yaml (stdlib only)."""
    text = path.read_text(encoding="utf-8")
    cfg: dict = {
        "mindprinting_version": 2,
        "agent": {},
        "model": {},
        "prompts": [],
        "brain_areas": [],
    }
    section = None
    cur_item: dict | None = None

    for raw in text.splitlines():
        if not raw.strip() or raw.lstrip().startswith("#"):
            continue
        indent = len(raw) - len(raw.lstrip(" "))
        line = raw.strip()

        if indent == 0:
            cur_item = None
            m = re.match(r"^(\w+):\s*(.*)$", line)
            if not m:
                continue
            key, val = m.group(1), m.group(2).strip().strip('"').strip("'")
            if val:
                cfg[key] = int(val) if val.isdigit() else val
                section = None
            else:
                section = key
            continue

        if section in ("agent", "model") and indent == 2:
            m = re.match(r"^(\w+):\s*(.*)$", line)
            if m:
                cfg[section][m.group(1)] = m.group(2).strip().strip('"').strip("'")
        elif section == "prompts":
            m = re.match(r"^-\s+file:\s*(.*)$", line)
            if m:
                cur_item = {"file": m.group(1).strip().strip('"').strip("'")}
                cfg["prompts"].append(cur_item)
            elif cur_item is not None:
                m2 = re.match(r"^(\w+):\s*(.*)$", line)
                if m2:
                    cur_item[m2.group(1)] = m2.group(2).strip().strip('"').strip("'")
        elif section == "brain_areas":
            m = re.match(r"^-\s+id:\s*(.*)$", line)
            if m:
                cur_item = {"id": m.group(1).strip().strip('"').strip("'")}
                cfg["brain_areas"].append(cur_item)
            elif cur_item is not None:
                m2 = re.match(r"^(\w+):\s*(.*)$", line)
                if m2:
                    cur_item[m2.group(1)] = m2.group(2).strip().strip('"').strip("'")

    return cfg


def load_valid_claims() -> set[str]:
    valid: set[str] = set()
    claims_dir = MINDPRINT_DIR / "knowledge" / "claims"
    for p in sorted(claims_dir.glob("*.yaml")):
        text = p.read_text(encoding="utf-8")
        valid.update(re.findall(r'claim_id:\s*["\']?(CLM-[A-Z]+-\d{3})["\']?', text))
    return valid


def parse_banned_vocabulary(voice_path: Path) -> list[str]:
    """Extract quoted phrases from bullet lines `- "..."` under `## Banned Vocabulary` in voice.md."""
    if not voice_path.exists():
        return []
    lines = voice_path.read_text(encoding="utf-8").splitlines()
    in_section = False
    phrases: list[str] = []
    for line in lines:
        s = line.strip()
        if re.match(r"^##\s+Banned Vocabulary\b", s, re.IGNORECASE):
            in_section = True
            continue
        if in_section and re.match(r"^##\s+", s):
            break
        if in_section and re.match(r"^[-*]\s+", s):
            # Capture double-quoted or curly-quoted phrases on bullet lines
            for m in re.finditer(r'["“]([^"”\n]{2,})["”]', s):
                phrase = m.group(1).strip()
                if phrase and phrase not in phrases:
                    phrases.append(phrase)
    return phrases


def lint_claims(targets: list[Path], valid_claims: set[str]) -> tuple[list[str], list[str], int]:
    """Check all CLM-* IDs resolve and flag live-state leaks outside exclusion contexts."""
    broken: list[str] = []
    live_leaks: list[str] = []
    total_refs: set[str] = set()

    for path in targets:
        rel = path.relative_to(ROOT).as_posix()
        lines = path.read_text(encoding="utf-8").splitlines()
        in_exclusion_block = False
        for idx, line in enumerate(lines, 1):
            if re.match(r"^#{1,4}\s+", line.strip()):
                in_exclusion_block = bool(LIVE_EXCLUSION_RE.search(line))
            for cid in CLM_RE.findall(line):
                total_refs.add(cid)
                if cid not in valid_claims:
                    broken.append(f"{rel}:L{idx} -> {cid}")
                if cid in LIVE_STATE_CLAIMS and not (in_exclusion_block or LIVE_EXCLUSION_RE.search(line)):
                    live_leaks.append(f"{rel}:L{idx} -> {cid} (live-state outside exclusion context)")

    return broken, live_leaks, len(total_refs)


def lint_banned_vocab(targets: list[Path], banned_phrases: list[str]) -> list[str]:
    """Audit files for bare occurrences of banned vocabulary phrases."""
    if not banned_phrases:
        return []
    patterns = [
        (phrase, re.compile(r"(?<!\w)" + re.escape(phrase) + r"(?!\w)", re.IGNORECASE))
        for phrase in banned_phrases
    ]
    hits: list[str] = []
    for path in targets:
        rel = path.relative_to(ROOT).as_posix()
        lines = path.read_text(encoding="utf-8").splitlines()
        in_banned_section = False
        for idx, line in enumerate(lines, 1):
            s = line.strip()
            if re.match(r"^#{1,4}\s+", s):
                in_banned_section = bool(re.search(r"banned|anti-clich|vocabulary.*avoid|never say", s, re.IGNORECASE))
            if in_banned_section or BANNED_EXEMPT_LINE_RE.search(line):
                continue
            for phrase, pat in patterns:
                if pat.search(line):
                    hits.append(f'{rel}:L{idx} -> "{phrase}"')
    return hits


def lint_hygiene(targets: list[Path]) -> list[str]:
    """Check for bare TODO, FIXME, XXX:, HACK, or PLACEHOLDER markers."""
    hits: list[str] = []
    for path in targets:
        rel = path.relative_to(ROOT).as_posix()
        for idx, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            m = HYGIENE_RE.search(line)
            if m:
                hits.append(f"{rel}:L{idx} -> {m.group(0)}")
    return hits


def concatenate_prompts(prompt_paths: list[Path]) -> str:
    parts: list[str] = []
    for p in prompt_paths:
        body = p.read_text(encoding="utf-8").strip()
        parts.append(f"<!-- prompt-section: {p.name} -->\n\n{body}")
    return "\n\n---\n\n".join(parts) + "\n"


def main() -> int:
    ap = argparse.ArgumentParser(description="Tertius Stage 8A Mindprint Compiler & Knowledge Linter")
    ap.add_argument("--lint-only", action="store_true", help="Run Gate G5 mechanical checks without writing compiled artifacts")
    args = ap.parse_args()

    if not CONFIG_PATH.exists():
        print(f"ERROR: missing config at {CONFIG_PATH}", file=sys.stderr)
        return 1

    cfg = parse_config(CONFIG_PATH)
    prompt_entries = [
        (item.get("modality", "core"), MINDPRINT_DIR / "prompts" / item["file"])
        for item in cfg["prompts"]
    ]
    prompt_paths = [p for _, p in prompt_entries]
    core_paths = [p for m, p in prompt_entries if m == "core"]
    interview_paths = [p for m, p in prompt_entries if m == "interview"]
    matching_paths = [p for m, p in prompt_entries if m == "matching"]
    bundle_entries = [
        (Path(item["bundle"]).parent.name, MINDPRINT_DIR / item["bundle"])
        for item in cfg["brain_areas"]
    ]

    missing_files = [
        p.relative_to(ROOT).as_posix()
        for p in prompt_paths + [bp for _, bp in bundle_entries]
        if not p.exists()
    ]
    if missing_files:
        print("FAIL: missing required Stage 6/7 source files:")
        for mf in missing_files:
            print(f"  - {mf}")
        return 1

    # Assemble Core + Interview + Matching prompts in memory for byte-cap checks
    core_bytes = concatenate_prompts(core_paths).encode("utf-8")
    interview_bytes = concatenate_prompts(interview_paths).encode("utf-8")
    matching_bytes = concatenate_prompts(matching_paths).encode("utf-8")
    interview_total = len(core_bytes) + len(interview_bytes)
    matching_total = len(core_bytes) + len(matching_bytes)
    byte_size = max(interview_total, matching_total)
    byte_ok = byte_size <= BYTE_CAP

    # Collect lint targets
    method_paths = sorted((MINDPRINT_DIR / "methods").glob("*.yaml"))
    test_dir = MINDPRINT_DIR / "evals"
    test_paths = sorted(test_dir.glob("*.yaml")) if test_dir.exists() else []
    bundle_paths = [bp for _, bp in bundle_entries]

    valid_claims = load_valid_claims()
    clm_targets = prompt_paths + bundle_paths + method_paths + test_paths
    broken_claims, live_leaks, unique_clm_count = lint_claims(clm_targets, valid_claims)

    voice_path = MINDPRINT_DIR / "prompts" / "voice.md"
    banned_phrases = parse_banned_vocabulary(voice_path)
    banned_audit_targets = [p for p in prompt_paths if p.name != "voice.md"] + bundle_paths
    banned_hits = lint_banned_vocab(banned_audit_targets, banned_phrases)

    hygiene_targets = prompt_paths + bundle_paths
    hygiene_hits = lint_hygiene(hygiene_targets)

    # Print crisp Gate G5 report
    print("=== TERTIUS MINDPRINT COMPILER & GATE G5 LINT ===")
    print(f"1. Byte cap:          {byte_size:,} / {BYTE_CAP:,} bytes -> {'PASS' if byte_ok else 'FAIL'}")
    print(
        f"2. Knowledge lint:    {unique_clm_count} unique CLM-* refs checked against {len(valid_claims)} claims | "
        f"broken={len(broken_claims)}, live_state_leaks={len(live_leaks)} -> "
        f"{'PASS' if not broken_claims and not live_leaks else 'FAIL'}"
    )
    print(
        f"3. Banned vocabulary: {len(banned_phrases)} phrases parsed from voice.md | "
        f"violations={len(banned_hits)} -> {'PASS' if not banned_hits else 'FAIL'}"
    )
    print(
        f"4. Artifact hygiene:  {len(hygiene_targets)} files scanned | "
        f"markers={len(hygiene_hits)} -> {'PASS' if not hygiene_hits else 'FAIL'}"
    )

    failed = (not byte_ok) or bool(broken_claims) or bool(live_leaks) or bool(banned_hits) or bool(hygiene_hits)
    if broken_claims:
        print("\nBroken CLM-* references:")
        for b in broken_claims[:25]:
            print(f"  - {b}")
    if live_leaks:
        print("\nLive-state (CLM-SPEC-043) leaks:")
        for l in live_leaks[:25]:
            print(f"  - {l}")
    if banned_hits:
        print("\nBanned-vocabulary violations:")
        for h in banned_hits[:25]:
            print(f"  - {h}")
    if hygiene_hits:
        print("\nArtifact hygiene markers:")
        for h in hygiene_hits[:25]:
            print(f"  - {h}")

    if failed:
        print("\nRESULT: FAILED Gate G5 lint. Compiled artifacts not written.")
        return 1

    if args.lint_only:
        print("\nRESULT: PASS (--lint-only; no files written).")
        return 0

    # Write compiled artifacts (Shared Core + Interview Modality + Matching Modality)
    bundles_out_dir = COMPILED_DIR / "bundles"
    bundles_out_dir.mkdir(parents=True, exist_ok=True)

    core_out = COMPILED_DIR / "core-prompt.md"
    interview_out = COMPILED_DIR / "interview-prompt.md"
    matching_out = COMPILED_DIR / "matching-prompt.md"
    core_out.write_bytes(core_bytes)
    interview_out.write_bytes(interview_bytes)
    matching_out.write_bytes(matching_bytes)

    # Remove legacy monolithic system-prompt.md if present
    legacy_sys = COMPILED_DIR / "system-prompt.md"
    if legacy_sys.exists():
        legacy_sys.unlink()

    hashes: dict[str, str] = {}
    hashes["compiled/core-prompt.md"] = sha256_bytes(core_bytes)
    hashes["compiled/interview-prompt.md"] = sha256_bytes(interview_bytes)
    hashes["compiled/matching-prompt.md"] = sha256_bytes(matching_bytes)
    hashes["config.yaml"] = sha256_file(CONFIG_PATH)

    for track, src_bundle in bundle_entries:
        dst = bundles_out_dir / f"{track}.md"
        bbytes = src_bundle.read_bytes()
        dst.write_bytes(bbytes)
        hashes[f"compiled/bundles/{track}.md"] = sha256_bytes(bbytes)

    for mp in method_paths:
        hashes[f"methods/{mp.name}"] = sha256_file(mp)

    for kp in sorted((MINDPRINT_DIR / "knowledge").glob("*.yaml")):
        hashes[f"knowledge/{kp.name}"] = sha256_file(kp)

    for cp in sorted((MINDPRINT_DIR / "knowledge" / "claims").glob("*.yaml")):
        hashes[f"knowledge/claims/{cp.name}"] = sha256_file(cp)

    combined_hash = sha256_bytes(core_bytes + interview_bytes + matching_bytes)
    short_sha = combined_hash[:12]
    call_sign = str(cfg.get("agent", {}).get("call_sign", "TERTIUS-01")).lower()
    prompt_version_id = f"{call_sign}-{short_sha}"

    manifest = {
        "version": str(cfg.get("agent", {}).get("generation", "01")),
        "mindprinting_version": cfg.get("mindprinting_version", 2),
        "agent_id": cfg.get("agent", {}).get("id", "tertius"),
        "call_sign": cfg.get("agent", {}).get("call_sign", "TERTIUS-01"),
        "target_deployment": cfg.get("target_deployment", "headless-claude-api"),
        "compiled_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "byte_size": byte_size,
        "byte_size_core": len(core_bytes),
        "byte_size_interview": interview_total,
        "byte_size_matching": matching_total,
        "byte_cap": BYTE_CAP,
        "prompt_version_id": prompt_version_id,
        "lint_passed": True,
        "checks": {
            "byte_cap_ok": byte_ok,
            "unique_claims_checked": unique_clm_count,
            "broken_claims": 0,
            "live_state_leaks": 0,
            "banned_phrases_parsed": len(banned_phrases),
            "banned_violations": 0,
            "hygiene_markers": 0,
        },
        "hashes": hashes,
    }
    manifest_out = COMPILED_DIR / "compile-manifest.json"
    manifest_out.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    print(f"\nRESULT: COMPILED OK -> {prompt_version_id}")
    print(f"  core:          {core_out.relative_to(ROOT)} ({len(core_bytes):,} bytes)")
    print(f"  interview:     {interview_out.relative_to(ROOT)} ({len(interview_bytes):,} bytes; total w/ core: {interview_total:,})")
    print(f"  matching:      {matching_out.relative_to(ROOT)} ({len(matching_bytes):,} bytes; total w/ core: {matching_total:,})")
    print(f"  bundles:       {len(bundle_entries)} written to {bundles_out_dir.relative_to(ROOT)}/")
    print(f"  manifest:      {manifest_out.relative_to(ROOT)} ({len(hashes)} SHA-256 hashes)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
