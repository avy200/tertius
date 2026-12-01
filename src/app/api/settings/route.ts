import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { and, eq, gt, inArray } from "drizzle-orm";
import { withUserAuth, clearSessionCookie } from "@/lib/auth";
import { releaseSlotHold } from "@/lib/redis";
import { cancelConfirmedMatch, type CancelMatchResult } from "@/lib/agent/proposals";
import { rescueCancelledSlot } from "@/lib/agent/runner";
import { z } from "zod";

const SettingsSchema = z.object({
  status: z.enum(["active", "paused", "opted_out"]),
  optedIn: z.boolean().optional(),
});

export const PATCH = withUserAuth(async (req, personId) => {
  try {
    const body = SettingsSchema.parse(await req.json());
    const db = getDb();
    const holdsToRelease: Array<{ personId: string; slotUtc: string }> = [];

    await db.transaction(async (tx) => {
      const now = new Date();
      await tx
        .update(schema.persons)
        .set({
          status: body.status,
          optedIn: body.optedIn ?? body.status !== "opted_out",
          updatedAt: now,
        })
        .where(eq(schema.persons.id, personId));

      if (body.status === "paused" || body.status === "opted_out") {
        const activeProps = await tx
          .select()
          .from(schema.proposals)
          .where(inArray(schema.proposals.status, ["active", "rescheduling"]))
          .for("update");
        for (const prop of activeProps) {
          const memberIds = Object.keys(prop.responses);
          if (!memberIds.includes(personId)) continue;
          await tx
            .update(schema.proposals)
            .set({ status: "passed", updatedAt: now })
            .where(eq(schema.proposals.id, prop.id));
          await tx
            .update(schema.matches)
            .set({ status: "failed", updatedAt: now })
            .where(eq(schema.matches.id, prop.matchId));
          const slotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
          if (slotUtc) {
            for (const pid of memberIds) {
              holdsToRelease.push({ personId: pid, slotUtc });
            }
          }
        }
      }
    });

    for (const h of holdsToRelease) {
      await releaseSlotHold(h.personId, h.slotUtc);
    }

    return NextResponse.json({ ok: true, status: body.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid settings" },
      { status: 400 }
    );
  }
});

/**
 * Privacy spec: opting out with deletion removes profile, transcripts, and intros,
 * and anonymizes their feedback (personId -> null).
 */
export const DELETE = withUserAuth(async (_req, personId) => {
  const db = getDb();
  const holdsToRelease: Array<{ personId: string; slotUtc: string }> = [];
  const cancelledMatches: CancelMatchResult[] = [];

  // Cancel any future confirmed matches before deleting account so counterparties aren't stranded
  const futureBookings = await db
    .select({ matchId: schema.bookings.matchId })
    .from(schema.bookings)
    .where(and(eq(schema.bookings.personId, personId), gt(schema.bookings.slotUtc, new Date())));
  const futureMatchIds = Array.from(new Set(futureBookings.map((b) => b.matchId)));
  if (futureMatchIds.length > 0) {
    const confirmedFutureMatches = await db
      .select({ id: schema.matches.id })
      .from(schema.matches)
      .where(and(inArray(schema.matches.id, futureMatchIds), eq(schema.matches.status, "confirmed")));
    for (const m of confirmedFutureMatches) {
      try {
        const cancelled = await cancelConfirmedMatch(m.id, personId);
        cancelledMatches.push(cancelled);
      } catch (err) {
        console.error(`[settings:DELETE] Could not cancel future match ${m.id}:`, err);
      }
    }
  }

  await db.transaction(async (tx) => {
    // Fail any active proposals involving this person so counterparties aren't stranded
    const activeProps = await tx
      .select()
      .from(schema.proposals)
      .where(inArray(schema.proposals.status, ["active", "rescheduling"]))
      .for("update");
    const now = new Date();
    for (const prop of activeProps) {
      const memberIds = Object.keys(prop.responses);
      if (!memberIds.includes(personId)) continue;
      await tx
        .update(schema.proposals)
        .set({ status: "passed", updatedAt: now })
        .where(eq(schema.proposals.id, prop.id));
      await tx
        .update(schema.matches)
        .set({ status: "failed", updatedAt: now })
        .where(eq(schema.matches.id, prop.matchId));
      const slotUtc = prop.slotOptionsUtc[prop.currentSlotIndex];
      if (slotUtc) {
        for (const pid of memberIds) {
          holdsToRelease.push({ personId: pid, slotUtc });
        }
      }
    }

    await tx.delete(schema.profiles).where(eq(schema.profiles.personId, personId));
    await tx.delete(schema.interviewTurns).where(eq(schema.interviewTurns.personId, personId));
    await tx.delete(schema.intros).where(eq(schema.intros.recipientId, personId));
    await tx.delete(schema.availabilityRules).where(eq(schema.availabilityRules.personId, personId));
    await tx
      .delete(schema.availabilityExceptions)
      .where(eq(schema.availabilityExceptions.personId, personId));
    await tx
      .update(schema.feedback)
      .set({ personId: null })
      .where(eq(schema.feedback.personId, personId));
    await tx
      .update(schema.persons)
      .set({ status: "opted_out", optedIn: false, updatedAt: now })
      .where(eq(schema.persons.id, personId));
  });

  for (const h of holdsToRelease) {
    await releaseSlotHold(h.personId, h.slotUtc);
  }

  // Post-commit: trigger rescue for any stood-up counterparties from cancelled future chats
  for (const cancelled of cancelledMatches) {
    try {
      await rescueCancelledSlot({
        stoodUpPersonIds: cancelled.stoodUpMemberIds,
        slotUtc: cancelled.slotUtc,
        excludePersonIds: [personId],
      });
    } catch (err) {
      console.error(`[settings:DELETE] Post-commit rescue failed for ${cancelled.matchId}:`, err);
    }
  }

  await clearSessionCookie();
  return NextResponse.json({ ok: true, deleted: true });
});
