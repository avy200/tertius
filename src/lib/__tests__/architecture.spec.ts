/**
 * architecture.spec.ts — Machine-Enforceable Architectural Constraints
 *
 * Prevents entropy from creeping back into the codebase across future changes
 * or parallel agent development. Runs in `pnpm test` and CI.
 */

import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const SRC_ROOT = path.resolve(process.cwd(), "src");

function walkTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "__tests__") continue;
      results.push(...walkTsFiles(full));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
}

describe("Enforceable Architecture", () => {
  it("domain.ts stays 100% pure (zero I/O, framework, env, or clock dependencies)", () => {
    const domainSrc = stripComments(fs.readFileSync(path.join(SRC_ROOT, "lib", "domain.ts"), "utf8"));
    const forbidden = [
      /from\s+["']@\/db/,
      /from\s+["']next\//,
      /from\s+["']\.\/redis/,
      /from\s+["']\.\/notifier/,
      /from\s+["']\.\/env/,
      /\bprocess\.env\b/,
      /\bDate\.now\b/,
      /\bfetch\s*\(/,
    ];
    for (const pat of forbidden) {
      expect(domainSrc, `domain.ts violated purity rule: ${pat}`).not.toMatch(pat);
    }
  });

  it("Single Source of Truth: zero direct process.env reads outside src/lib/env.ts", () => {
    const files = walkTsFiles(SRC_ROOT);
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(SRC_ROOT, file);
      if (rel === path.join("lib", "env.ts")) continue;
      const content = fs.readFileSync(file, "utf8");
      if (/\bprocess\.env\b/.test(content)) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("Privacy law: zero /api/diag/** routes ever reference interviewTurns / interview_turns", () => {
    const diagDir = path.join(SRC_ROOT, "app", "api", "diag");
    const diagFiles = walkTsFiles(diagDir);
    expect(diagFiles.length).toBeGreaterThanOrEqual(12);

    for (const file of diagFiles) {
      const rel = path.relative(SRC_ROOT, file);
      const content = stripComments(fs.readFileSync(file, "utf8"));
      expect(content, `${rel} must never touch interview transcripts`).not.toMatch(
        /\binterviewTurns\b|\binterview_turns\b/
      );
    }
  });

  it("Canonical Diagnostics Auth: every /api/diag/** route uses withDiagAuth", () => {
    const diagDir = path.join(SRC_ROOT, "app", "api", "diag");
    const diagFiles = walkTsFiles(diagDir).filter((f) => f.endsWith("route.ts"));
    expect(diagFiles.length).toBeGreaterThanOrEqual(12);

    for (const file of diagFiles) {
      const rel = path.relative(SRC_ROOT, file);
      const content = fs.readFileSync(file, "utf8");
      expect(content, `${rel} must wrap handlers with withDiagAuth`).toMatch(/\bwithDiagAuth\b/);
    }
  });

  it("Runtime loads ONLY compiled mindprint artifacts (never raw agent/prompts/)", () => {
    const files = walkTsFiles(SRC_ROOT);
    for (const file of files) {
      const rel = path.relative(SRC_ROOT, file);
      const content = fs.readFileSync(file, "utf8");
      expect(content, `${rel} must not bypass agent/compiled/`).not.toMatch(
        /agent\/prompts|agent\/bundles/
      );
    }
  });

  it("Model isolation: zero @anthropic-ai/sdk imports outside src/lib/model.ts", () => {
    const files = walkTsFiles(SRC_ROOT);
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(SRC_ROOT, file);
      if (rel === path.join("lib", "model.ts")) continue;
      const content = stripComments(fs.readFileSync(file, "utf8"));
      if (/@anthropic-ai\/sdk/.test(content)) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("Thin API layer: zero /api/** routes import src/lib/model directly", () => {
    const apiDir = path.join(SRC_ROOT, "app", "api");
    const apiFiles = walkTsFiles(apiDir);
    const offenders: string[] = [];
    for (const file of apiFiles) {
      const rel = path.relative(SRC_ROOT, file);
      const content = stripComments(fs.readFileSync(file, "utf8"));
      if (/from\s+["']@\/lib\/model["']/.test(content)) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("SDK isolation: luxon, @upstash/*, and ics stay strictly inside their own adapters", () => {
    const rules: Array<{ pkg: RegExp; owner: string }> = [
      { pkg: /from\s+["']luxon["']/, owner: path.join("lib", "time.ts") },
      { pkg: /from\s+["']@upstash\//, owner: path.join("lib", "redis.ts") },
      { pkg: /from\s+["']ics["']/, owner: path.join("lib", "calendar.ts") },
    ];
    const files = walkTsFiles(SRC_ROOT);
    const offenders: string[] = [];
    for (const file of files) {
      const rel = path.relative(SRC_ROOT, file);
      const content = stripComments(fs.readFileSync(file, "utf8"));
      for (const r of rules) {
        if (rel !== r.owner && r.pkg.test(content)) {
          offenders.push(`${rel} imported ${r.pkg} (owner: ${r.owner})`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("Axiomatic decoupling: proposals.ts never imports intros/cafes (DP5 -/-> DP6) and notifier.ts never owns OTP (DP3 -/-> DP5)", () => {
    const proposalsSrc = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "agent", "proposals.ts"), "utf8")
    );
    expect(proposalsSrc).not.toMatch(/from\s+["']\.\/intros["']|from\s+["']\.\/cafes["']/);

    const notifierSrc = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "notifier.ts"), "utf8")
    );
    expect(notifierSrc).not.toMatch(/\botpCodes\b|\bverifyCode\b/);
  });
});
