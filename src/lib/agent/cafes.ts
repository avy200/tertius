/**
 * cafes.ts — Herald Square Meeting-Point Coordination (DP4)
 *
 * Extracted from `proposals.ts` to keep DP4 -> DP5 -> DP6 strictly lower-triangular.
 * Owns shuffled cafe menu generation for match creation.
 */

import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function getShuffledCafeOrder(): Promise<string[]> {
  const db = getDb();
  const activeCafes = await db
    .select({ id: schema.cafes.id })
    .from(schema.cafes)
    .where(eq(schema.cafes.active, true));
  return shuffle(activeCafes.map((c) => c.id));
}
