"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { OnboardingSteps } from "@/components/OnboardingSteps";
import type { ProfileField } from "@/lib/domain";

const FIELD_LABELS: Record<string, string> = {
  obsession: "Current Obsession",
  teachable: "Could Teach in 20 Minutes",
  ask: "Quarterly Ask",
  past_lives: "Past Lives & Side Interests",
  wish_asked: "Question I Wish People Asked",
  matching_brief: "Tertius Matching Brief (Private — Never Shared)",
  private_note: "Private Matching Context",
};

export default function ProfilePage() {
  const router = useRouter();
  const [bio, setBio] = useState("");
  const [tags, setTags] = useState("");
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [isApproved, setIsApproved] = useState(false);
  const [version, setVersion] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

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
      });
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
      if (!res.ok) throw new Error("Failed to save profile");
      const data = await res.json();
      setIsApproved(true);
      setVersion(data.profile?.version ?? version);
      setSavedMsg("Bio & profile saved!");
      if (!isApproved) {
        setTimeout(() => router.push("/availability"), 700);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <OnboardingSteps current={2} />

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold text-white">Your Bio & Profile</h1>
              {version !== null && (
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    isApproved
                      ? "border border-emerald-400/40 bg-emerald-500/10 text-emerald-300"
                      : "border border-amber-400/40 bg-amber-500/10 text-amber-200"
                  }`}
                >
                  {isApproved ? `Approved v${version}` : "Draft — review & approve"}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Edit your bio anytime. Toggle each field between{" "}
              <span className="text-cyan-300">Shareable in intros</span> and{" "}
              <span className="text-fuchsia-300">Matching only</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={reInterview}
            disabled={resetting}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:opacity-50"
          >
            {resetting ? "Resetting..." : "Re-interview with Tertius"}
          </button>
        </div>

        <form onSubmit={saveProfile} className="mt-6 space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Short Bio (in your voice)
            </label>
            <textarea
              rows={3}
              required
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-slate-950 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div className="space-y-3">
            {fields.map((f, idx) => (
              <div
                key={f.key}
                className="rounded-xl border border-white/10 bg-slate-900/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                    {FIELD_LABELS[f.key] ?? f.key}
                  </span>
                  {f.key === "matching_brief" ? (
                    <span className="rounded-full border border-fuchsia-400/40 bg-fuchsia-500/20 px-3 py-1 text-[11px] font-semibold text-fuchsia-300">
                      Private (matching only)
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => toggleVisibility(idx)}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        f.visibility === "shareable"
                          ? "border border-cyan-400/40 bg-cyan-500/20 text-cyan-300"
                          : "border border-fuchsia-400/40 bg-fuchsia-500/20 text-fuchsia-300"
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
                  className="mt-2 w-full rounded-md border border-white/10 bg-black/50 px-3 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-slate-950 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          {savedMsg && <p className="text-sm text-emerald-400">{savedMsg}</p>}

          <button
            type="submit"
            disabled={saving || fields.length === 0}
            className="w-full rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-4 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Saving..." : isApproved ? "Save Bio Changes" : "Approve Bio & Continue →"}
          </button>
        </form>
      </main>
    </div>
  );
}
