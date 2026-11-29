/**
 * integration.db.spec.ts — Live Postgres / Neon Branch Concurrency Integration Test
 *
 * Opt-in: runs when `RUN_DB_INTEGRATION=true` (e.g. `pnpm test:integration` or CI preview branch).
 * Deliberately races concurrent `accept` calls on the same proposal to prove:
 *   1. `SELECT ... FOR UPDATE` serializes unanimous confirmation cleanly.
 *   2. Postgres unique index `(person_id, slot_utc)` prevents double-booking.
 */

import { describe, it, expect } from "vitest";
import crypto from "crypto";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { createProposalForMatch, respondToProposal } from "@/lib/tertius/proposals";

const runLive = process.env.RUN_DB_INTEGRATION === "true";

describe.skipIf(!runLive)("Postgres / Neon Integration — Raced Accepts & Unique Bookings", () => {
  it("handles simultaneous accepts from both members without duplicate bookings", async () => {
    const db = getDb();
    const suffix = crypto.randomBytes(3).toString("hex");
    const pA = `p_race_a_${suffix}`;
    const pB = `p_race_b_${suffix}`;
    const slotUtc = new Date(Date.now() + 72 * 3600 * 1000).toISOString();

    await db.insert(schema.persons).values([
      {
        id: pA,
        name: "Race A",
        email: `${pA}@test.local`,
        phone: `+1999000${suffix.slice(0, 4)}`,
        role: "PM",
        team: "Product",
      },
      {
        id: pB,
        name: "Race B",
        email: `${pB}@test.local`,
        phone: `+1999111${suffix.slice(0, 4)}`,
        role: "Eng",
        team: "Data",
      },
    ]);

    try {
      const { matchId, proposalId } = await createProposalForMatch({
        members: [pA, pB],
        trioOrigin: "pair",
        slotsUtc: [slotUtc],
        rationale: "Race condition integration test",
        rationaleQuotes: [{ personId: pA, fieldKey: "ask", quote: "test" }],
        runId: `run_race_${suffix}`,
      });

      // Deliberately fire both accepts concurrently
      const [resA, resB] = await Promise.all([
        respondToProposal({ proposalId, personId: pA, action: "accept" }),
        respondToProposal({ proposalId, personId: pB, action: "accept" }),
      ]);

      // Exactly one of the two serialized transactions confirms the match
      const confirmedCount = [resA, resB].filter((r) => r.confirmed === true).length;
      expect(confirmedCount).toBe(1);

      const bookingRows = await db
        .select()
        .from(schema.bookings)
        .where(eq(schema.bookings.matchId, matchId));
      expect(bookingRows).toHaveLength(2);
    } finally {
      await db.delete(schema.persons).where(eq(schema.persons.id, pA));
      await db.delete(schema.persons).where(eq(schema.persons.id, pB));
    }
  });
});
