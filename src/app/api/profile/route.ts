import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { desc, eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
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
        value: z.string().min(1).max(600),
        visibility: z.enum(["shareable", "matching_only"]),
      })
    )
    .min(1),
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

    const nextVersion = (latest[0]?.version ?? 0) + 1;

    // Privacy hard-floor: `matching_brief` is ALWAYS `matching_only` (never shareable in intros)
    const sanitizedFields = body.fields.map((f) =>
      f.key === "matching_brief" ? { ...f, visibility: "matching_only" as const } : f
    );

    const [created] = await db
      .insert(schema.profiles)
      .values({
        personId,
        version: nextVersion,
        bio: body.bio,
        tags: body.tags,
        fields: sanitizedFields,
        approvedAt: body.approve ? new Date() : null,
      })
      .returning();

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
