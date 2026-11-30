"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { OnboardingSteps } from "@/components/OnboardingSteps";
import type { ProfileField } from "@/lib/domain";

const FIELD_LABELS: Record<string, string> = {
  obsession: "Current obsession",
  teachable: "Could teach in 20 minutes",
  ask: "Quarterly ask",
  past_lives: "Past lives & side interests",
  wish_asked: "Question I wish people asked",
  matching_brief: "Tertius matching brief (private)",
  private_note: "Private matching context",
};

export default function ProfilePage() {
  const router = useRouter();
  const [bio, setBio] = useState("");
  const [tags, setTags] = useState("");
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [isApproved, setIsApproved] = useState(false);
  const [version, setVersion] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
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
        setBio(d.profile.bio);
        setTags((d.profile.tags ?? []).join(", "));
        setFields(d.profile.fields ?? []);
        setIsApproved(Boolean(d.profile.approvedAt));
        setVersion(d.profile.version ?? null);
      })
      .finally(() => setLoading(false));
  }, [router]);

  function toggleVisibility(idx: number) {
    setFields((prev) =>
      prev.map((f, i) =>
        i === idx
          ? { ...f, visibility: f.visibility === "shareable" ? "matching_only" : "shareable" }
          : f
      )
    );
  }

  function updateValue(idx: number, val: string) {
    setFields((prev) => prev.map((f, i) => (i === idx ? { ...f, value: val } : f)));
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
          tags: tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          fields,
          approve: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save profile");
      const wasApproved = isApproved;
      setIsApproved(true);
      setVersion(data.profile?.version ?? version);
      setSavedMsg(wasApproved ? "Bio & profile saved." : "Approved — heading to Calendar & Hours…");
      if (!wasApproved) {
        setTimeout(() => router.push("/availability"), 750);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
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

  if (fields.length === 0 && !bio) {
    return (
      <AppShell top={<OnboardingSteps current={2} />}>
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
            No bio draft yet
          </h1>
          <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
            Have a quick 2-minute chat with Tertius first—it will draft your bio and profile fields
            for you to edit and approve.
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
                  Your bio &amp; profile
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
                Toggle fields between <span className="text-[#73daca]">Shareable</span> and{" "}
                <span className="text-[#d6a4c2]">Matching only</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={reInterview}
              disabled={resetting}
              className="pixel-btn-secondary px-3"
            >
              {resetting ? "Resetting..." : "Re-interview"}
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
            disabled={saving || fields.length === 0}
            className="pixel-btn px-4"
          >
            {saving ? "Saving..." : isApproved ? "Save bio changes" : "Approve bio & continue"}
          </button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={saveProfile} className="space-y-4 pb-2">
          <div className="pixel-panel px-4 pb-4 pt-5 sm:px-5">
            <label
              htmlFor="bio-input"
              className="font-dos block text-[17px] uppercase tracking-[0.1em] text-[#73daca]"
            >
              Short bio (in your voice)
            </label>
            <textarea
              id="bio-input"
              rows={3}
              required
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="pixel-input mt-2 px-3.5 py-2.5 text-[14px] leading-relaxed"
            />
          </div>

          <div className="space-y-3.5">
            {fields.map((f, idx) => (
              <div key={f.key} className="pixel-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-dos text-[18px] uppercase tracking-[0.08em] text-[#e2eaf6]">
                    {FIELD_LABELS[f.key] ?? f.key}
                  </span>
                  {f.key === "matching_brief" ? (
                    <span className="pixel-chip pixel-chip-rose">Private · matching only</span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleVisibility(idx)}
                      className={`pixel-chip min-h-[34px] transition ${
                        f.visibility === "shareable" ? "pixel-chip-mint" : "pixel-chip-rose"
                      }`}
                    >
                      {f.visibility === "shareable" ? "Shareable in intros" : "Matching only"}
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={f.value}
                  onChange={(e) => updateValue(idx, e.target.value)}
                  className="pixel-input mt-2.5 px-3 py-2 text-[13.5px] leading-relaxed"
                />
              </div>
            ))}
          </div>

          <div className="pixel-card p-4">
            <label
              htmlFor="tags-input"
              className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
            >
              Tags (comma-separated)
            </label>
            <input
              id="tags-input"
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="pixel-input mt-2 px-3.5 text-base"
            />
          </div>

        </form>
    </AppShell>
  );
}
