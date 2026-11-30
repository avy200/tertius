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
  appUrl: string;
  sessionSecret: string;
  diagEnabled: boolean;
  diagToken: string | undefined;
  cronSecret: string | undefined;
  commitSha: string;
}

export function getEnv(): EnvConfig {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  return {
    nodeEnv,
    isProd: nodeEnv === "production",
    databaseUrl: process.env.DATABASE_URL || undefined,
    upstashRedisUrl: process.env.UPSTASH_REDIS_REST_URL || undefined,
    upstashRedisToken: process.env.UPSTASH_REDIS_REST_TOKEN || undefined,
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || undefined,
    aiGatewayBaseUrl: process.env.AI_GATEWAY_BASE_URL || undefined,
    aiGatewayApiKey: process.env.AI_GATEWAY_API_KEY || undefined,
    tertiusModel: process.env.TERTIUS_MODEL || "claude-sonnet-5-5",
    tertiusFastModel: process.env.TERTIUS_FAST_MODEL || "claude-haiku-5-5",
    tertiusEffort: process.env.TERTIUS_EFFORT || undefined,
    tertiusFastEffort: process.env.TERTIUS_FAST_EFFORT || undefined,
    telnyxApiKey: process.env.TELNYX_API_KEY || undefined,
    telnyxVerifyProfileId: process.env.TELNYX_VERIFY_PROFILE_ID || undefined,
    telnyxFromNumber: process.env.TELNYX_FROM_NUMBER || undefined,
    appUrl: (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, ""),
    sessionSecret:
      process.env.SESSION_SECRET || "dev-secret-change-in-production-min-32-chars",
    diagEnabled: process.env.DIAG_ENABLED === "true",
    diagToken: process.env.DIAG_TOKEN || undefined,
    cronSecret: process.env.CRON_SECRET || undefined,
    commitSha: process.env.VERCEL_GIT_COMMIT_SHA || "local",
  };
}

export function hasLlmCredentials(): boolean {
  const e = getEnv();
  return Boolean(e.aiGatewayApiKey || e.anthropicApiKey);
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
