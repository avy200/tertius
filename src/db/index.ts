import { Pool as NeonPool, neonConfig } from "@neondatabase/serverless";
import { drizzle as drizzleNeon, type NeonDatabase } from "drizzle-orm/neon-serverless";
import { Pool as PgPool } from "pg";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import ws from "ws";
import * as schema from "./schema";
import { getEnv } from "@/lib/env";

// Required for Neon WebSocket Pool in Node.js (supports SELECT ... FOR UPDATE transactions)
neonConfig.webSocketConstructor = ws;

function isLocalPostgresUrl(connectionString: string): boolean {
  try {
    const host = new URL(connectionString).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

let _neonPool: NeonPool | null = null;
let _pgPool: PgPool | null = null;

export function getPool(): NeonPool | PgPool {
  const connectionString = getEnv().databaseUrl;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (isLocalPostgresUrl(connectionString)) {
    if (!_pgPool) {
      _pgPool = new PgPool({ connectionString });
    }
    return _pgPool;
  }
  if (!_neonPool) {
    _neonPool = new NeonPool({ connectionString });
  }
  return _neonPool;
}

export function getDb(): NeonDatabase<typeof schema> {
  const connectionString = getEnv().databaseUrl;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (isLocalPostgresUrl(connectionString)) {
    return drizzlePg(getPool() as PgPool, { schema }) as unknown as NeonDatabase<
      typeof schema
    >;
  }
  return drizzleNeon(getPool() as NeonPool, { schema });
}

export type DbClient = NeonDatabase<typeof schema>;
export { schema };
