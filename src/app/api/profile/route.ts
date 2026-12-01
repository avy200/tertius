import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { desc, eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { shouldClearInterviewTurnsOnProfileSave } from "@/lib/domain";
import { extractHooksFromSelfBio } from "@/lib/agent/interview";
import { z } from "zod";

const ProfileSaveSchema = z.object({
  bio: z
    .string()
    .trim()
    .min(10, "Write a bit more — your bio needs at least a sentence.")
    .max(2000, "Keep your bio under 2,000 characters."),
  tags: z.array(z.string().min(1).max(40)).max(12).default([]),
  fields: z
    .array(
      z.object({
        key: z.string().min(1),
        value: z.string().trim().min(1).max(2000),
        visibility: z.enum(["shareable", "matching_only"]),
      })
    )
    .optional(),
  selfAuthored: z.boolean().optional(),
  reextractHooks: z.boolean().optional(),
  privateNote: z.string().trim().max(1500).optional(),
  approve: z.boolean().default(true),
});

export const POST = withUserAuth(async (req, personId) => {
  try {
    const body = ProfileSaveSchema.parse(await req.json());
    const db = getDb();

    const latest = await db
      .select()
      .from(schema.profiles)
      .where(eq(schema.profiles.personId, personId))
      .orderBy(desc(schema.profiles.version))
      .limit(1);

    let finalBio = body.bio;
    let finalTags = body.tags;
    let finalFields = body.fields ?? [];

    if (body.selfAuthored || body.reextractHooks) {
      const [person] = await db
        .select()
        .from(schema.persons)
        .where(eq(schema.persons.id, personId))
        .limit(1);

      const sourceFields =
        body.fields && body.fields.length > 0
          ? body.fields
          : ((latest[0]?.fields as Array<{
              key: string;
              value: string;
              visibility: "shareable" | "matching_only";
            }> | null) ?? []);

      const existingMatchingOnly = body.reextractHooks
        ? sourceFields
            .filter(
              (f) =>
                f.visibility === "matching_only" ||
                f.key === "matching_brief" ||
                f.key === "private_note"
            )
            .map((f) => ({ ...f, visibility: "matching_only" as const }))
        : [];

      const effectivePrivateNote =
        body.privateNote ??
        existingMatchingOnly.find((f) => f.key === "private_note")?.value;

      const extracted = await extractHooksFromSelfBio(
        {
          name: person?.name ?? "",
          role: person?.role ?? "",
          team: person?.team ?? "",
        },
        body.bio,
        effectivePrivateNote
      );

      finalBio = extracted.bio;
      finalTags = extracted.tags;
      finalFields = [...extracted.fields];

      if (body.reextractHooks && existingMatchingOnly.length > 0) {
        const existingBrief = existingMatchingOnly.find(
          (f) => f.key === "matching_brief"
        );
        if (existingBrief) {
          const briefIdx = finalFields.findIndex((f) => f.key === "matching_brief");
          if (briefIdx >= 0) {
            finalFields[briefIdx] = existingBrief;
          } else {
            finalFields.push(existingBrief);
          }
        }
        for (const m of existingMatchingOnly) {
          if (m.key === "private_note" || m.key === "matching_brief") continue;
          if (!finalFields.some((f) => f.key === m.key)) {
            finalFields.push(m);
          }
        }
      }
    } else if (finalFields.length === 0) {
      return NextResponse.json(
        { error: "Profile fields are required." },
        { status: 400 }
      );
    }

    const nextVersion = (latest[0]?.version ?? 0) + 1;

    // Privacy hard-floor: `matching_brief` and `private_note` are ALWAYS `matching_only`
    const sanitizedFields = finalFields.map((f) =>
      f.key === "matching_brief" || f.key === "private_note"
        ? { ...f, visibility: "matching_only" as const }
        : f
    );

    const [created] = await db
      .insert(schema.profiles)
      .values({
        personId,
        version: nextVersion,
        bio: finalBio,
        tags: finalTags,
        fields: sanitizedFields,
        approvedAt: body.approve ? new Date() : null,
      })
      .returning();

    // Invariant 10: preserve turns during unapproved draft review; clear raw transcript on approval.
    if (shouldClearInterviewTurnsOnProfileSave(body.approve)) {
      await db
        .delete(schema.interviewTurns)
        .where(eq(schema.interviewTurns.personId, personId));
    }

    return NextResponse.json({ profile: created });
  } catch (err) {
    const message =
      err instanceof z.ZodError
        ? (err.issues[0]?.message ?? "Please check your bio and try again.")
        : err instanceof Error
          ? err.message
          : "Could not save your bio.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
});
