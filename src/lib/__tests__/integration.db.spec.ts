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
import { eq, inArray } from "drizzle-orm";
import {
  addRescueMemberToConfirmedPair,
  createProposalForMatch,
  respondToProposal,
  sweepProposalTimers,
} from "@/lib/agent/proposals";
import { getNotifier } from "@/lib/notifier";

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

  it("serializes raced trio-rescue fold-ins so a confirmed pair grows strictly 2 -> 3 with bumped icsSequence on all 3 bookings", async () => {
    const db = getDb();
    const suffix = crypto.randomBytes(3).toString("hex");
    const ids = [`p_r1_${suffix}`, `p_r2_${suffix}`, `p_r3_${suffix}`, `p_r4_${suffix}`];
    const slotUtc = new Date(Date.now() + 96 * 3600 * 1000).toISOString();
    let createdMatchId = "";

    await db.insert(schema.persons).values([
      { id: ids[0], name: "R1", email: `${ids[0]}@test.local`, phone: `+1999200${suffix.slice(0, 4)}`, role: "PM", team: "Product" },
      { id: ids[1], name: "R2", email: `${ids[1]}@test.local`, phone: `+1999201${suffix.slice(0, 4)}`, role: "Eng", team: "Engineering" },
      { id: ids[2], name: "R3", email: `${ids[2]}@test.local`, phone: `+1999202${suffix.slice(0, 4)}`, role: "Des", team: "Design" },
      { id: ids[3], name: "R4", email: `${ids[3]}@test.local`, phone: `+1999203${suffix.slice(0, 4)}`, role: "Ops", team: "Operations" },
    ]);

    try {
      const { matchId, proposalId } = await createProposalForMatch({
        members: [ids[0], ids[1]],
        trioOrigin: "pair",
        slotsUtc: [slotUtc],
        rationale: "Rescue race test",
        rationaleQuotes: [{ personId: ids[0], fieldKey: "ask", quote: "test" }],
        runId: `run_rescue_${suffix}`,
      });
      createdMatchId = matchId;

      await respondToProposal({ proposalId, personId: ids[0], action: "accept" });
      const conf = await respondToProposal({ proposalId, personId: ids[1], action: "accept" });
      expect(conf.confirmed).toBe(true);

      // Race two different stood-up people trying to rescue into the same confirmed pair
      const settled = await Promise.allSettled([
        addRescueMemberToConfirmedPair({ existingMatchId: matchId, rescuePersonId: ids[2], slotUtc }),
        addRescueMemberToConfirmedPair({ existingMatchId: matchId, rescuePersonId: ids[3], slotUtc }),
      ]);

      const successes = settled.filter((s) => s.status === "fulfilled");
      const failures = settled.filter((s) => s.status === "rejected");
      expect(successes).toHaveLength(1);
      expect(failures).toHaveLength(1);

      const [matchRow] = await db.select().from(schema.matches).where(eq(schema.matches.id, matchId));
      expect(matchRow.members).toHaveLength(3);
      expect(matchRow.trioOrigin).toBe("rescue");

      const bookingRows = await db.select().from(schema.bookings).where(eq(schema.bookings.matchId, matchId));
      expect(bookingRows).toHaveLength(3);
      expect(bookingRows.every((b) => b.icsSequence === 2)).toBe(true);
    } finally {
      if (createdMatchId) {
        await db.delete(schema.matches).where(eq(schema.matches.id, createdMatchId));
      }
      await db.delete(schema.persons).where(inArray(schema.persons.id, ids));
    }
  });

  it("enforces mutual exclusion when sweepProposalTimers races respondToProposal at expiry", async () => {
    const db = getDb();
    const suffix = crypto.randomBytes(3).toString("hex");
    const pA = `p_sw_a_${suffix}`;
    const pB = `p_sw_b_${suffix}`;
    const slotUtc = new Date(Date.now() + 120 * 3600 * 1000).toISOString();
    let createdMatchId = "";

    await db.insert(schema.persons).values([
      { id: pA, name: "SW A", email: `${pA}@test.local`, phone: `+1999300${suffix.slice(0, 4)}`, role: "PM", team: "Product" },
      { id: pB, name: "SW B", email: `${pB}@test.local`, phone: `+1999301${suffix.slice(0, 4)}`, role: "Eng", team: "Data" },
    ]);

    try {
      const { matchId, proposalId } = await createProposalForMatch({
        members: [pA, pB],
        trioOrigin: "pair",
        slotsUtc: [slotUtc],
        rationale: "Sweep race test",
        rationaleQuotes: [{ personId: pA, fieldKey: "ask", quote: "test" }],
        runId: `run_sweep_${suffix}`,
      });
      createdMatchId = matchId;

      await respondToProposal({ proposalId, personId: pA, action: "accept" });

      // Move expiresAt slightly into the past so sweep & accept race at the boundary
      const pastExpiry = new Date(Date.now() - 1000);
      await db
        .update(schema.proposals)
        .set({ expiresAt: pastExpiry })
        .where(eq(schema.proposals.id, proposalId));

      await Promise.all([
        respondToProposal({ proposalId, personId: pB, action: "accept" }),
        sweepProposalTimers(new Date()),
      ]);

      const [propRow] = await db.select().from(schema.proposals).where(eq(schema.proposals.id, proposalId));
      const bookingRows = await db.select().from(schema.bookings).where(eq(schema.bookings.matchId, matchId));

      // Must be cleanly expired with 0 bookings (never half-confirmed)
      expect(propRow.status).toBe("expired");
      expect(bookingRows).toHaveLength(0);
    } finally {
      if (createdMatchId) {
        await db.delete(schema.matches).where(eq(schema.matches.id, createdMatchId));
      }
      await db.delete(schema.persons).where(inArray(schema.persons.id, [pA, pB]));
    }
  });

  it("suppresses outbound SMS for paused/opted-out users and enforces 15-min walk buffer on back-to-back bookings", async () => {
    const db = getDb();
    const suffix = crypto.randomBytes(3).toString("hex");
    const pA = `p_wb_a_${suffix}`;
    const pB = `p_wb_b_${suffix}`;
    const pC = `p_wb_c_${suffix}`;
    const pPaused = `p_wb_p_${suffix}`;
    const slot1 = new Date(Date.now() + 144 * 3600 * 1000);
    // Back-to-back 45 min later (violates 15-min walk buffer!)
    const slot2 = new Date(slot1.getTime() + 45 * 60_000);

    await db.insert(schema.persons).values([
      { id: pA, name: "Walk A", email: `${pA}@test.local`, phone: `+1999400${suffix.slice(0, 4)}`, role: "PM", team: "Product" },
      { id: pB, name: "Walk B", email: `${pB}@test.local`, phone: `+1999401${suffix.slice(0, 4)}`, role: "Eng", team: "Engineering" },
      { id: pC, name: "Walk C", email: `${pC}@test.local`, phone: `+1999402${suffix.slice(0, 4)}`, role: "Des", team: "Design" },
      { id: pPaused, name: "Paused", email: `${pPaused}@test.local`, phone: `+1999403${suffix.slice(0, 4)}`, role: "Ops", team: "Operations", status: "paused", optedIn: false },
    ]);

    const createdMatches: string[] = [];
    try {
      // 1. Outbound SMS to paused/opted-out user is suppressed at the notifier boundary
      const smsRes = await getNotifier().sendSms(pPaused, `+1999403${suffix.slice(0, 4)}`, "tertius_note", "Hello");
      expect(smsRes.sent).toBe(false);
      expect(smsRes.reason).toBe("opted_out_or_paused");

      // 2. Confirm slot1 for pA + pB, then attempt back-to-back slot2 (only 45 min later) for pA + pC
      const first = await createProposalForMatch({
        members: [pA, pB],
        trioOrigin: "pair",
        slotsUtc: [slot1.toISOString()],
        rationale: "Walk buffer first match",
        rationaleQuotes: [{ personId: pA, fieldKey: "ask", quote: "test" }],
        runId: `run_wb1_${suffix}`,
      });
      createdMatches.push(first.matchId);
      await respondToProposal({ proposalId: first.proposalId, personId: pA, action: "accept" });
      await respondToProposal({ proposalId: first.proposalId, personId: pB, action: "accept" });

      const second = await createProposalForMatch({
        members: [pA, pC],
        trioOrigin: "pair",
        slotsUtc: [slot2.toISOString()],
        rationale: "Walk buffer conflict match",
        rationaleQuotes: [{ personId: pA, fieldKey: "ask", quote: "test" }],
        runId: `run_wb2_${suffix}`,
      });
      createdMatches.push(second.matchId);
      await respondToProposal({ proposalId: second.proposalId, personId: pA, action: "accept" });

      await expect(
        respondToProposal({ proposalId: second.proposalId, personId: pC, action: "accept" })
      ).rejects.toThrow(/walk buffer/i);
    } finally {
      if (createdMatches.length > 0) {
        await db.delete(schema.matches).where(inArray(schema.matches.id, createdMatches));
      }
      await db.delete(schema.persons).where(inArray(schema.persons.id, [pA, pB, pC, pPaused]));
    }
  });
});
