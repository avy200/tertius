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

  it("Privacy law: zero /api/diag/** routes ever reference interviewTurns / interview_turns or googleCalendarTokens", () => {
    const diagDir = path.join(SRC_ROOT, "app", "api", "diag");
    const diagFiles = walkTsFiles(diagDir);
    expect(diagFiles.length).toBeGreaterThanOrEqual(12);

    for (const file of diagFiles) {
      const rel = path.relative(SRC_ROOT, file);
      const content = stripComments(fs.readFileSync(file, "utf8"));
      expect(content, `${rel} must never touch interview transcripts`).not.toMatch(
        /\binterviewTurns\b|\binterview_turns\b/
      );
      expect(content, `${rel} must never touch OAuth calendar tokens`).not.toMatch(
        /\bgoogleCalendarTokens\b|\bgoogle_calendar_tokens\b/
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

  it("Canonical Participant Auth: every participant /api/** route uses withUserAuth", () => {
    const apiDir = path.join(SRC_ROOT, "app", "api");
    const routeFiles = walkTsFiles(apiDir).filter((f) => f.endsWith("route.ts"));
    const excludedPrefixes = ["auth/", "calendar/google/callback/", "cron/", "diag/"];
    const participantRoutes = routeFiles.filter((file) => {
      const rel = path.relative(apiDir, file).split(path.sep).join("/");
      return !excludedPrefixes.some((prefix) => rel.startsWith(prefix));
    });
    expect(participantRoutes.length).toBeGreaterThanOrEqual(10);

    for (const file of participantRoutes) {
      const rel = path.relative(SRC_ROOT, file);
      const content = stripComments(fs.readFileSync(file, "utf8"));
      expect(content, `${rel} must wrap handlers with withUserAuth`).toMatch(/\bwithUserAuth\b/);
    }
  });

  it("Constant-time cron auth: daily-sweep uses constantTimeEqual (never raw !== on cronSecret)", () => {
    const cronSrc = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "app", "api", "cron", "daily-sweep", "route.ts"), "utf8")
    );
    expect(cronSrc).toMatch(/\bconstantTimeEqual\b/);
    expect(cronSrc).not.toMatch(/!==[^\n;]*\bcronSecret\b|\bcronSecret\b[^\n;]*!==/);
  });

  it("Deadlock-free locking: every .for('update') query on schema.persons in proposals.ts includes .orderBy(", () => {
    const proposalsSrc = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "agent", "proposals.ts"), "utf8")
    );
    const personLockQueries = [
      ...proposalsSrc.matchAll(/\.from\(\s*schema\.persons\s*\)([^;]*?)\.for\(\s*["']update["']\s*\)/g),
    ];
    expect(personLockQueries.length).toBeGreaterThanOrEqual(1);
    for (const match of personLockQueries) {
      expect(
        match[0],
        "Every FOR UPDATE lock on schema.persons must include .orderBy(...) for deterministic lock ordering"
      ).toContain(".orderBy(");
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

  it("Axiomatic decoupling: proposals.ts never imports intros/cafes (DP5 -/-> DP4) and notifier.ts never owns OTP (DP3 -/-> DP3)", () => {
    const proposalsSrc = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "agent", "proposals.ts"), "utf8")
    );
    expect(proposalsSrc).not.toMatch(/from\s+["']\.\/intros["']|from\s+["']\.\/cafes["']/);

    const notifierSrc = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "notifier.ts"), "utf8")
    );
    expect(notifierSrc).not.toMatch(/\botpCodes\b|\bverifyCode\b/);
  });

  it("Computed Axiomatic Design Matrix: entire src/** import graph is strictly lower-triangular (DP1..DP7) and acyclic (DAG)", () => {
    // Explicit DP layer assignment for every module in src/
    const LAYER_MAP: Record<string, number> = {
      // DP1: Pure invariants, time math, env, pure schemas
      "lib/domain.ts": 1,
      "lib/time.ts": 1,
      "lib/env.ts": 1,
      "lib/agent/schemas.ts": 1,
      // DP2: Persistence & external SDK adapters
      "db/schema.ts": 2,
      "db/index.ts": 2,
      "db/cafes.seed.ts": 2,
      "db/seed.ts": 2,
      "lib/model.ts": 2,
      "lib/redis.ts": 2,
      "lib/calendar.ts": 2,
      "lib/google-calendar.ts": 2,
      // DP3: Identity, session, OTP & pure notification transport
      "lib/auth.ts": 3,
      "lib/otp.ts": 3,
      "lib/notifier.ts": 3,
      // DP4: Mindprint, snapshot, validation, interview, intros, cafes
      "lib/agent/mindprint.ts": 4,
      "lib/agent/snapshot.ts": 4,
      "lib/agent/validate.ts": 4,
      "lib/agent/interview.ts": 4,
      "lib/agent/intros.ts": 4,
      "lib/agent/cafes.ts": 4,
      // DP5: Proposal state machine
      "lib/agent/proposals.ts": 5,
      // DP6: Top-level matching runner
      "lib/agent/runner.ts": 6,
    };

    function classifyLayer(rel: string): number {
      const norm = rel.split(path.sep).join("/");
      if (norm in LAYER_MAP) return LAYER_MAP[norm];
      if (norm.startsWith("app/") || norm.startsWith("components/")) return 7;
      throw new Error(`Unclassified module in Axiomatic Design Matrix: ${norm}`);
    }

    function resolveImport(fromFile: string, specifier: string): string | null {
      let base: string;
      if (specifier.startsWith("@/")) {
        base = path.join(SRC_ROOT, specifier.slice(2));
      } else if (specifier.startsWith(".")) {
        base = path.resolve(path.dirname(fromFile), specifier);
      } else {
        return null; // external package
      }
      const candidates = [
        base,
        `${base}.ts`,
        `${base}.tsx`,
        path.join(base, "index.ts"),
        path.join(base, "index.tsx"),
      ];
      for (const c of candidates) {
        if (fs.existsSync(c) && fs.statSync(c).isFile()) {
          return path.relative(SRC_ROOT, c).split(path.sep).join("/");
        }
      }
      return null;
    }

    const files = walkTsFiles(SRC_ROOT);
    const graph = new Map<string, string[]>();
    const matrix: number[][] = Array.from({ length: 7 }, () => Array(7).fill(0));
    const upwardViolations: string[] = [];

    for (const file of files) {
      const fromRel = path.relative(SRC_ROOT, file).split(path.sep).join("/");
      const fromLayer = classifyLayer(fromRel);
      const content = stripComments(fs.readFileSync(file, "utf8"));
      const importRegex = /\bfrom\s+["']([^"']+)["']/g;
      const deps: string[] = [];
      let m: RegExpExecArray | null;
      while ((m = importRegex.exec(content)) !== null) {
        const targetRel = resolveImport(file, m[1]);
        if (!targetRel) continue;
        deps.push(targetRel);
        const toLayer = classifyLayer(targetRel);
        matrix[fromLayer - 1][toLayer - 1] += 1;
        if (toLayer > fromLayer) {
          upwardViolations.push(`DP${fromLayer} (${fromRel}) -> DP${toLayer} (${targetRel})`);
        }
      }
      graph.set(fromRel, deps);
    }

    // 1. Assert strict lower-triangularity: every entry above diagonal (i < j) is 0
    expect(upwardViolations).toEqual([]);
    for (let i = 0; i < 7; i++) {
      for (let j = i + 1; j < 7; j++) {
        expect(matrix[i][j], `Upper-triangle entry M[DP${i + 1}][DP${j + 1}] must be 0`).toBe(0);
      }
    }

    // 2. Assert module-level DAG (zero cycles even within the same DP layer)
    const state = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
    const cycles: string[] = [];
    function dfs(node: string, stack: string[]) {
      state.set(node, 1);
      for (const next of graph.get(node) ?? []) {
        const s = state.get(next) ?? 0;
        if (s === 1) {
          cycles.push([...stack.slice(stack.indexOf(next)), next].join(" -> "));
        } else if (s === 0) {
          dfs(next, [...stack, next]);
        }
      }
      state.set(node, 2);
    }
    for (const node of graph.keys()) {
      if ((state.get(node) ?? 0) === 0) dfs(node, [node]);
    }
    expect(cycles).toEqual([]);
  });

  it("enforces Interview Sandbox Isolation: interview.ts & /api/interview have zero pool/snapshot/matching access", () => {
    const interviewMod = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "agent", "interview.ts"), "utf8")
    );
    expect(interviewMod).not.toMatch(/from\s+["']@\/db/);
    expect(interviewMod).not.toMatch(/from\s+["'][^"']*(?:snapshot|proposals|runner|intros|cafes|redis|notifier)["']/);
    expect(interviewMod).toMatch(/buildSystemBlocks\(\s*["']interview["']/);
    expect(interviewMod).not.toMatch(/buildSystemBlocks\(\s*["']matching["']/);

    const runnerMod = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "agent", "runner.ts"), "utf8")
    );
    const introsMod = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "lib", "agent", "intros.ts"), "utf8")
    );
    expect(runnerMod).toMatch(/buildSystemBlocks\(\s*["']matching["']/);
    expect(runnerMod).not.toMatch(/buildSystemBlocks\(\s*["']interview["']/);
    expect(introsMod).toMatch(/buildSystemBlocks\(\s*["']matching["']/);
    expect(introsMod).not.toMatch(/buildSystemBlocks\(\s*["']interview["']/);

    const interviewRoute = stripComments(
      fs.readFileSync(path.join(SRC_ROOT, "app", "api", "interview", "route.ts"), "utf8")
    );
    expect(interviewRoute).not.toMatch(/schema\.(?:matches|proposals|bookings|feedback|agentRuns|cafes|profiles)/);
    expect(interviewRoute).not.toMatch(/buildRoomSnapshot|runMatching/);
  });

  it("enforces UI Styleguide & Single-Window AppShell laws across src/app and src/components", () => {
    const uiFiles = [
      ...walkTsFiles(path.join(SRC_ROOT, "app")),
      ...walkTsFiles(path.join(SRC_ROOT, "components")),
    ].filter((f) => !f.includes(`${path.sep}api${path.sep}`));

    const legacyColorViolations: string[] = [];
    const confirmViolations: string[] = [];
    const shellViolations: string[] = [];
    const backdropViolations: string[] = [];

    for (const file of uiFiles) {
      const rel = path.relative(SRC_ROOT, file).split(path.sep).join("/");
      const code = stripComments(fs.readFileSync(file, "utf8"));

      if (/#0c0618|\bfuchsia-|\bpurple-|#ff4f9a/i.test(code)) {
        legacyColorViolations.push(rel);
      }
      if (/\b(?:window\.)?confirm\s*\(/.test(code)) {
        confirmViolations.push(rel);
      }
      if (rel !== "app/page.tsx" && rel.startsWith("app/") && rel.endsWith("/page.tsx")) {
        if (!code.includes("AppShell")) shellViolations.push(rel);
      }
      if (
        code.includes("VaporwaveBackdrop") &&
        rel !== "app/page.tsx" &&
        rel !== "components/AppShell.tsx" &&
        rel !== "components/VaporwaveBackdrop.tsx"
      ) {
        backdropViolations.push(rel);
      }
    }

    expect(legacyColorViolations).toEqual([]);
    expect(confirmViolations).toEqual([]);
    expect(shellViolations).toEqual([]);
    expect(backdropViolations).toEqual([]);
  });
});
