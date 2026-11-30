import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq, inArray } from "drizzle-orm";
import { buildSignedLink, withUserAuth } from "@/lib/auth";
import { getCalendarProvider } from "@/lib/google-calendar";
import { getEnv } from "@/lib/env";
import { respondToProposal } from "@/lib/agent/proposals";
import { generateMatchIntros } from "@/lib/agent/intros";
import { getNotifier } from "@/lib/notifier";
import { formatSlot } from "@/lib/time";
import { z } from "zod";

const BodySchema = z.object({
  action: z.enum(["accept", "other_time", "pass"]),
});

export const POST = withUserAuth(
  async (req: Request, personId: string, context: { params: Promise<{ id: string }> }) => {
    try {
      const { id } = await context.params;
      const { action } = BodySchema.parse(await req.json());
      const result = await respondToProposal({ proposalId: id, personId, action });

      // Post-commit orchestration (outside DB transaction!):
      // 1. Generate personalized intros
      // 2. Send real Google Calendar invite (if at least one member has Google Calendar connected)
      // 3. Send confirmation SMS
      if (result.confirmed && result.memberIds && result.slotUtc) {
        await generateMatchIntros(result.matchId);
        const db = getDb();
        const memberRows = await db
          .select()
          .from(schema.persons)
          .where(inArray(schema.persons.id, result.memberIds));
        const slotDate = new Date(result.slotUtc);
        const slotLabel = formatSlot(slotDate.getTime()).labelNy;

        try {
          const names = memberRows.map((m) => m.name.split(" ")[0]).join(" & ");
          const matchUrl = `${getEnv().appUrl}/match/${result.matchId}`;
          const created = await getCalendarProvider().createMatchEvent({
            memberIds: result.memberIds,
            attendeeEmails: memberRows.map((m) => m.email),
            startUtc: slotDate,
            title: `Tertius Coffee: ${names}`,
            description: `45-minute cross-disciplinary coffee chat arranged by Tertius.\n\nRead your intro & pick a Herald Square cafe: ${matchUrl}`,
            location: "Herald Square (cafe TBD)",
          });
          if (created) {
            await db
              .update(schema.matches)
              .set({
                googleEventId: created.eventId,
                googleEventOwnerId: created.ownerPersonId,
                updatedAt: new Date(),
              })
              .where(eq(schema.matches.id, result.matchId));
          }
        } catch {
          // Non-fatal: SMS & ICS fallback still deliver confirmation cleanly
        }

        const notifier = getNotifier();
        for (const person of memberRows) {
          const link = buildSignedLink(`/match/${result.matchId}`, person.id);
          await notifier.sendSms(
            person.id,
            person.phone,
            "match_confirmed",
            `Confirmed! Coffee chat ${slotLabel}. Read your intro & pick a cafe: ${link}`
          );
        }
      }

      return NextResponse.json(result);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to respond" },
        { status: 400 }
      );
    }
  }
);
