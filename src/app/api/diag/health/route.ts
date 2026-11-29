import { NextResponse } from "next/server";
import { withDiagAuth } from "@/lib/auth";
import { getDb } from "@/db";
import { sql } from "drizzle-orm";
import { pingRedis } from "@/lib/redis";
import { getCompileManifest } from "@/lib/tertius/mindprint";
import { getEnv, getEnvHealthSummary } from "@/lib/env";

export const GET = withDiagAuth(async () => {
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
  const { missingRequiredEnv, missingOptionalProdEnv } = getEnvHealthSummary();

  return NextResponse.json({
    ok: postgresOk && redis.ok,
    postgres: postgresOk,
    redis,
    missingRequiredEnv,
    missingOptionalProdEnv,
    commit: getEnv().commitSha,
    promptVersion: manifest.prompt_version_id,
    mindprintCompiledAt: manifest.compiled_at,
  });
});
