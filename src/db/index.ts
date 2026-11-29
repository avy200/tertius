import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "./schema";
import { getEnv } from "@/lib/env";

// Required for Neon WebSocket Pool in Node.js (supports SELECT ... FOR UPDATE transactions)
neonConfig.webSocketConstructor = ws;

let _pool: Pool | null = null;

export function getPool(): Pool {
  if (!_pool) {
    const connectionString = getEnv().databaseUrl;
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured");
    }
    _pool = new Pool({ connectionString });
  }
  return _pool;
}

export function getDb() {
  return drizzle(getPool(), { schema });
}

export type DbClient = ReturnType<typeof getDb>;
export { schema };
