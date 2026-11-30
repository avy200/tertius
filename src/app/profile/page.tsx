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
        setBio(d.profile.bio ?? "");
        setTags(d.profile.tags ?? []);
        setFields(d.profile.fields ?? []);
        setIsApproved(Boolean(d.profile.approvedAt));
      })
      .finally(() => setLoading(false));
  }, [router]);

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
      if (!res.ok) throw new Error(data.error ?? "Could not save bio.");
      const wasApproved = isApproved;
      setIsApproved(true);
      setSavedMsg(wasApproved ? "Saved." : "Saved — next up, your hours…");
      if (!wasApproved) {
        setTimeout(() => router.push("/availability"), 700);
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
            No bio yet
          </h1>
          <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
            Have a quick chat with Tertius first—it will write your bio from the conversation.
          </p>
          <Link
            href="/interview"
            className="pixel-btn mt-5 inline-flex items-center justify-center px-4"
          >
            Chat with Tertius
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
          <div className="flex items-start justify-between gap-2">
            <div>
              <h1 className="phosphor font-dos text-[28px] leading-none text-[#e2eaf6]">
                Your bio
              </h1>
              <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
                Shaped from your chat with Tertius. Tweak any line so it sounds right.
              </p>
            </div>
            <button
              type="button"
              onClick={reInterview}
              disabled={resetting}
              className="pixel-btn-secondary shrink-0 px-3"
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
            {saving ? "Saving..." : isApproved ? "Save bio" : "Looks good"}
          </button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={saveProfile} className="pb-2">
        <div className="pixel-panel px-4 pb-4 pt-5 sm:px-5">
          <label htmlFor="bio-input" className="sr-only">
            Your bio
          </label>
          <textarea
            id="bio-input"
            rows={12}
            required
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="pixel-input app-scroll px-3.5 py-3 text-[14px] leading-[1.75]"
          />
        </div>
      </form>
    </AppShell>
  );
}
