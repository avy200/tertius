/**
 * cafes.ts — Herald Square Meeting-Point Coordination (DP6)
 *
 * Extracted from `proposals.ts` to break the DP5 <-> DP6 coupling cycle.
 * Owns shuffled cafe menu generation and the 24h-ahead default-cafe sweep.
 */

import { getDb, schema } from "@/db";
import { eq, inArray } from "drizzle-orm";
import { formatSlot } from "@/lib/time";
import { getCalendarProvider } from "@/lib/google-calendar";
import { getNotifier } from "@/lib/notifier";
import { buildSignedLink } from "@/lib/auth";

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

/**
 * Assigns the first cafe in a confirmed match's shuffled menu 24h ahead
 * if nobody has picked yet, and sends one SMS notification.
 */
export async function sweepDefaultCafes(now: Date = new Date()): Promise<number> {
  const db = getDb();
  const notifier = getNotifier();
  let defaultedCafes = 0;

  const confirmedMatches = await db
    .select()
    .from(schema.matches)
    .where(eq(schema.matches.status, "confirmed"));

  for (const m of confirmedMatches) {
    if (m.cafeId || m.menuOrder.length === 0) continue;
    const bookingRows = await db
      .select()
      .from(schema.bookings)
      .where(eq(schema.bookings.matchId, m.id))
      .limit(1);
    const b = bookingRows[0];
    if (!b) continue;

    const hoursUntil = (b.slotUtc.getTime() - now.getTime()) / 3600_000;
    if (hoursUntil > 0 && hoursUntil <= 24) {
      const defaultCafeId = m.menuOrder[0];
      await db
        .update(schema.matches)
        .set({ cafeId: defaultCafeId, cafeSetBy: "tertius_default", updatedAt: now })
        .where(eq(schema.matches.id, m.id));

      const cafeRows = await db
        .select()
        .from(schema.cafes)
        .where(eq(schema.cafes.id, defaultCafeId))
        .limit(1);
      const cafe = cafeRows[0];
      if (cafe) {
        if (m.googleEventId && m.googleEventOwnerId) {
          try {
            await getCalendarProvider().updateMatchEventLocation({
              ownerPersonId: m.googleEventOwnerId,
              eventId: m.googleEventId,
              location: `${cafe.name}, ${cafe.address}`,
            });
          } catch {
            // Non-fatal: SMS and ICS fallback still deliver the meeting point
          }
        }
        const memberRows = await db
          .select()
          .from(schema.persons)
          .where(inArray(schema.persons.id, m.members));
        const slotLabel = formatSlot(b.slotUtc.getTime()).labelNy;
        for (const person of memberRows) {
          const link = buildSignedLink(`/match/${m.id}`, person.id);
          await notifier.sendSms(
            person.id,
            person.phone,
            "cafe_default",
            `Meeting point set for ${slotLabel}: ${cafe.name} (${cafe.address}). Details: ${link}`
          );
        }
      }
      defaultedCafes += 1;
    }
  }

  return defaultedCafes;
}
