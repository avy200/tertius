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
  const [initialBio, setInitialBio] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [isApproved, setIsApproved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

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
        const loadedBio = d.profile.bio ?? "";
        setBio(loadedBio);
        setInitialBio(loadedBio);
        setTags(d.profile.tags ?? []);
        setFields(d.profile.fields ?? []);
        setIsApproved(Boolean(d.profile.approvedAt));
      })
      .finally(() => setLoading(false));
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(id);
  }, [toast]);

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
    if (bio.trim().length < 10) {
      setToast({ kind: "error", text: "Write a bit more — your bio needs at least a sentence." });
      return;
    }
    setSaving(true);
    setToast(null);
    try {
      const trimmedBio = bio.trim();
      const bioChanged = trimmedBio !== initialBio.trim();
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: trimmedBio,
          tags,
          fields,
          ...(bioChanged ? { reextractHooks: true } : {}),
          approve: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save your bio.");
      if (data.profile) {
        setInitialBio(data.profile.bio ?? trimmedBio);
        setTags(data.profile.tags ?? tags);
        setFields(data.profile.fields ?? fields);
      } else {
        setInitialBio(trimmedBio);
      }
      const wasApproved = isApproved;
      setIsApproved(true);
      setToast({ kind: "ok", text: wasApproved ? "Bio saved." : "Saved — next up, your hours." });
      if (!wasApproved) {
        setTimeout(() => router.push("/availability"), 750);
      }
    } catch (err) {
      setToast({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not save your bio.",
      });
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
          <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">No bio yet</h1>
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
          <h1 className="phosphor font-dos text-[28px] leading-none text-[#e2eaf6]">Your bio</h1>
          <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
            Shaped from your chat with Tertius. Tweak any line so it sounds right.
          </p>
        </div>
      }
      footer={
        <div className="relative">
          {toast && (
            <button
              type="button"
              role="alert"
              onClick={() => setToast(null)}
              className={`absolute bottom-full left-0 right-0 mb-3 flex items-center justify-between gap-2 border px-3.5 py-2 text-left text-[12px] shadow-lg backdrop-blur-md transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca] ${
                toast.kind === "error"
                  ? "border-[#e08289]/55 bg-[#160b0f]/95 text-[#f2b8bd]"
                  : "border-[#73daca]/50 bg-[#081416]/95 text-[#b4efe4]"
              }`}
            >
              <span>{toast.text}</span>
              <span className="font-dos text-[14px] uppercase opacity-70">×</span>
            </button>
          )}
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
      <form id="profile-form" onSubmit={saveProfile} noValidate className="flex h-full flex-col">
        <div className="pixel-panel flex min-h-0 flex-1 flex-col px-4 pb-4 pt-3.5 sm:px-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            {!isApproved ? (
              <button
                type="button"
                onClick={() => router.push("/interview")}
                className="pixel-chip transition hover:border-[#73daca] hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
              >
                ← Back to chat
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={reInterview}
              disabled={resetting}
              className="pixel-chip transition hover:border-[#7aa2f7] hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca] disabled:opacity-50"
            >
              {resetting ? "Resetting…" : "Re-chat"}
            </button>
          </div>
          <label htmlFor="bio-input" className="sr-only">
            Your bio
          </label>
          <textarea
            id="bio-input"
            required
            value={bio}
            onChange={(e) => {
              setBio(e.target.value);
              if (toast?.kind === "error") setToast(null);
            }}
            className="pixel-input app-scroll min-h-0 flex-1 resize-none overflow-y-auto px-3.5 py-3 text-[14px] leading-[1.75]"
          />
        </div>
      </form>
    </AppShell>
  );
}
