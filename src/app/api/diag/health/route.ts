import { NextResponse } from "next/server";
import { isDiagAuthorized } from "@/lib/auth";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";
import { pingRedis } from "@/lib/redis";
import { getCompileManifest } from "@/lib/tertius/mindprint";

export async function GET(req: Request) {
  const auth = isDiagAuthorized(req);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let postgresOk = false;
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    postgresOk = true;
  } catch {
    postgresOk = false;
  }

  const redis = await pingRedis();
  const manifest = getCompileManifest();

  const requiredEnv = ["DATABASE_URL", "SESSION_SECRET", "DIAG_TOKEN"];
  const optionalProdEnv = [
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "ANTHROPIC_API_KEY",
    "TELNYX_API_KEY",
  ];

  return NextResponse.json({
    ok: postgresOk && redis.ok,
    postgres: postgresOk,
    redis,
    missingRequiredEnv: requiredEnv.filter((k) => !process.env[k]),
    missingOptionalProdEnv: optionalProdEnv.filter((k) => !process.env[k]),
    commit: process.env.VERCEL_GIT_COMMIT_SHA ?? "local",
    promptVersion: manifest.prompt_version_id,
    mindprintCompiledAt: manifest.compiled_at,
  });
}
