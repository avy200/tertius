"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { OnboardingSteps } from "@/components/OnboardingSteps";
import type { ProfileField } from "@/lib/domain";

export default function ProfilePage() {
  const router = useRouter();
  const [bio, setBio] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [isApproved, setIsApproved] = useState(false);
  const [version, setVersion] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [showPrivate, setShowPrivate] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/me")
      .then((r) => {
        if (r.status === 401) {
          router.push("/");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d?.profile) return;
        setBio(d.profile.bio ?? "");
        setTags(d.profile.tags ?? []);
        setFields(d.profile.fields ?? []);
        setIsApproved(Boolean(d.profile.approvedAt));
        setVersion(d.profile.version ?? null);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const matchingBriefIndex = fields.findIndex((f) => f.key === "matching_brief");
  const matchingBrief = matchingBriefIndex >= 0 ? fields[matchingBriefIndex] : null;

  function updateMatchingBrief(val: string) {
    setFields((prev) =>
      prev.map((f, i) => (i === matchingBriefIndex ? { ...f, value: val } : f))
    );
  }

  async function reInterview() {
    setResetting(true);
    await fetch("/api/interview", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reset: true }),
    });
    router.push("/interview");
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio,
          tags,
          fields,
          approve: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save bio");
      const wasApproved = isApproved;
      setIsApproved(true);
      setVersion(data.profile?.version ?? version);
      setSavedMsg(wasApproved ? "Bio saved." : "Approved — heading to Calendar & Hours…");
      if (!wasApproved) {
        setTimeout(() => router.push("/availability"), 750);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save bio.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <AppShell top={<OnboardingSteps current={2} />}>
        <p className="font-dos p-10 text-center text-[20px] text-[#8c9bb8]">Loading your bio…</p>
      </AppShell>
    );
  }

  if (!bio && fields.length === 0) {
    return (
      <AppShell top={<OnboardingSteps current={2} />}>
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
            No bio draft yet
          </h1>
          <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
            Have a quick 2-minute chat with Tertius first—it will write a thoughtful bio for you to
            edit and approve.
          </p>
          <Link
            href="/interview"
            className="pixel-btn mt-5 inline-flex items-center justify-center px-4"
          >
            Start chat with Tertius
          </Link>
        </section>
      </AppShell>
    );
  }

  return (
    <AppShell
      top={
        <div>
          <OnboardingSteps current={2} />
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="phosphor font-dos text-[28px] leading-none text-[#e2eaf6]">
                  Your bio
                </h1>
                {version !== null && (
                  <span
                    className={`pixel-chip ${isApproved ? "pixel-chip-mint" : "pixel-chip-amber"}`}
                  >
                    {isApproved ? `v${version}` : "Draft"}
                  </span>
                )}
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                Written from your chat with Tertius. Edit any line so it feels true to you.
              </p>
            </div>
            <button
              type="button"
              onClick={reInterview}
              disabled={resetting}
              className="pixel-btn-secondary px-3"
            >
              {resetting ? "Resetting..." : "Re-chat"}
            </button>
          </div>
        </div>
      }
      footer={
        <div className="space-y-2">
          {error && (
            <p role="alert" className="font-dos text-[17px] text-[#e08289]">
              {error}
            </p>
          )}
          {savedMsg && <p className="font-dos text-[18px] text-[#73daca]">{savedMsg}</p>}
          <button
            type="submit"
            form="profile-form"
            disabled={saving || !bio.trim()}
            className="pixel-btn px-4"
          >
            {saving ? "Saving..." : isApproved ? "Save bio" : "Approve bio & continue"}
          </button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={saveProfile} className="space-y-4 pb-2">
        <div className="pixel-panel px-4 pb-4 pt-5 sm:px-5">
          <label htmlFor="bio-input" className="sr-only">
            Your bio
          </label>
          <textarea
            id="bio-input"
            rows={10}
            required
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="pixel-input app-scroll px-3.5 py-3 text-[14px] leading-[1.7]"
          />
          {tags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span key={tag} className="pixel-chip">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {matchingBrief && (
          <div className="pixel-card p-4">
            <button
              type="button"
              onClick={() => setShowPrivate((v) => !v)}
              aria-expanded={showPrivate}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="font-dos text-[17px] uppercase tracking-[0.08em] text-[#d6a4c2]">
                Private matching notes (Tertius only)
              </span>
              <span className="font-dos text-[15px] uppercase tracking-[0.08em] text-[#8c9bb8]">
                {showPrivate ? "Hide" : "View"}
              </span>
            </button>
            {showPrivate && (
              <div className="mt-3 space-y-2">
                <p className="text-[11.5px] leading-relaxed text-[#8c9bb8]">
                  Never shared in intros—used only by Tertius to spot unexpected overlaps.
                </p>
                <textarea
                  rows={4}
                  value={matchingBrief.value}
                  onChange={(e) => updateMatchingBrief(e.target.value)}
                  className="pixel-input app-scroll px-3 py-2.5 text-[13px] leading-relaxed"
                />
              </div>
            )}
          </div>
        )}
      </form>
    </AppShell>
  );
}
