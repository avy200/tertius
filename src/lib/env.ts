/**
 * env.ts — Single Source of Truth for Environment Configuration
 *
 * Enforced by `src/lib/__tests__/architecture.spec.ts`:
 * no other file in `src/` should read `process.env` directly.
 */

export interface EnvConfig {
  nodeEnv: string;
  isProd: boolean;
  databaseUrl: string | undefined;
  upstashRedisUrl: string | undefined;
  upstashRedisToken: string | undefined;
  anthropicApiKey: string | undefined;
  aiGatewayBaseUrl: string | undefined;
  aiGatewayApiKey: string | undefined;
  /** LLM backend: "anthropic" (default API/Gateway) or "claude-cli" (local dev via `claude -p`). */
  modelProvider: "anthropic" | "claude-cli";
  /** Path or binary name for Claude Code CLI when modelProvider="claude-cli". */
  claudeCliBin: string;
  /** Model for judgment work (matching, intros, profile drafts, evals). */
  tertiusModel: string;
  /** Model for light, latency-sensitive work (interview turns, eval judge). */
  tertiusFastModel: string;
  /** Optional effort (low|medium|high|xhigh|max) per tier; unset = model default. */
  tertiusEffort: string | undefined;
  tertiusFastEffort: string | undefined;
  telnyxApiKey: string | undefined;
  telnyxVerifyProfileId: string | undefined;
  telnyxFromNumber: string | undefined;
  textbeltApiKey: string | undefined;
  googleClientId: string | undefined;
  googleClientSecret: string | undefined;
  googleRedirectUri: string;
  calendarEncryptionKey: string;
  appUrl: string;
  sessionSecret: string;
  diagEnabled: boolean;
  diagToken: string | undefined;
  cronSecret: string | undefined;
  teams: string[];
  commitSha: string;
}

const DEFAULT_TEAMS = [
  "Engineering",
  "Product",
  "Design",
  "Data & Research",
  "Operations & Strategy",
];

export function getEnv(): EnvConfig {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const isProd = nodeEnv === "production";
  const explicitProvider = process.env.TERTIUS_MODEL_PROVIDER;
  const modelProvider: "anthropic" | "claude-cli" = isProd
    ? "anthropic"
    : explicitProvider === "anthropic"
      ? "anthropic"
      : explicitProvider === "claude-cli" || Boolean(process.env.CLAUDE_CLI_BIN)
        ? "claude-cli"
        : "anthropic";

  return {
    nodeEnv,
    isProd,
    databaseUrl: process.env.DATABASE_URL || undefined,
    upstashRedisUrl: process.env.UPSTASH_REDIS_REST_URL || undefined,
    upstashRedisToken: process.env.UPSTASH_REDIS_REST_TOKEN || undefined,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || undefined,
    aiGatewayBaseUrl: process.env.AI_GATEWAY_BASE_URL || undefined,
    aiGatewayApiKey: process.env.AI_GATEWAY_API_KEY || undefined,
    modelProvider,
    claudeCliBin: process.env.CLAUDE_CLI_BIN || "claude",
    tertiusModel: process.env.TERTIUS_MODEL || "claude-sonnet-5-5",
    tertiusFastModel: process.env.TERTIUS_FAST_MODEL || "claude-haiku-5-5",
    tertiusEffort: process.env.TERTIUS_EFFORT || undefined,
    tertiusFastEffort: process.env.TERTIUS_FAST_EFFORT || undefined,
    telnyxApiKey: process.env.TELNYX_API_KEY || undefined,
    telnyxVerifyProfileId: process.env.TELNYX_VERIFY_PROFILE_ID || undefined,
    telnyxFromNumber: process.env.TELNYX_FROM_NUMBER || undefined,
    textbeltApiKey: process.env.TEXTBELT_API_KEY || undefined,
    googleClientId: process.env.GOOGLE_CLIENT_ID || undefined,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || undefined,
    googleRedirectUri:
      process.env.GOOGLE_REDIRECT_URI ||
      `${(process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "")}/api/calendar/google/callback`,
    calendarEncryptionKey:
      process.env.CALENDAR_TOKEN_ENCRYPTION_KEY ||
      process.env.SESSION_SECRET ||
      "dev-secret-change-in-production-min-32-chars",
    appUrl: (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
    sessionSecret:
      process.env.SESSION_SECRET || "dev-secret-change-in-production-min-32-chars",
    diagEnabled: process.env.DIAG_ENABLED === "true",
    diagToken: process.env.DIAG_TOKEN || undefined,
    cronSecret: process.env.CRON_SECRET || undefined,
    teams: process.env.TEAMS
      ? process.env.TEAMS.split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : DEFAULT_TEAMS,
    commitSha: process.env.VERCEL_GIT_COMMIT_SHA || "local",
  };
}

export function hasLlmCredentials(): boolean {
  const e = getEnv();
  return Boolean(
    e.modelProvider === "claude-cli" || e.aiGatewayApiKey || e.anthropicApiKey
  );
}

/**
 * Returns a child-process env with all Anthropic API / Gateway key variables stripped,
 * guaranteeing `ClaudeCliModel` uses the local Claude Code login rather than billing `ANTHROPIC_API_KEY`.
 */
export function getClaudeCliSpawnEnv(): NodeJS.ProcessEnv {
  const childEnv: NodeJS.ProcessEnv = { ...process.env };
  delete childEnv.ANTHROPIC_API_KEY;
  delete childEnv.ANTHROPIC_AUTH_TOKEN;
  delete childEnv.AI_GATEWAY_API_KEY;
  delete childEnv.AI_GATEWAY_BASE_URL;
  return childEnv;
}

export function getEnvHealthSummary(): {
  missingRequiredEnv: string[];
  missingOptionalProdEnv: string[];
} {
  const required = ["DATABASE_URL", "SESSION_SECRET", "DIAG_TOKEN"];
  const optionalProd = [
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "ANTHROPIC_API_KEY",
    "TELNYX_API_KEY",
  ];
  return {
    missingRequiredEnv: required.filter((k) => !process.env[k]),
    missingOptionalProdEnv: optionalProd.filter((k) => !process.env[k]),
  };
}
