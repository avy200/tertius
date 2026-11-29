"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import type { ProfileField } from "@/lib/domain";

const FIELD_LABELS: Record<string, string> = {
  obsession: "Current Obsession",
  teachable: "Could Teach in 20 Minutes",
  ask: "Quarterly Ask",
  past_lives: "Past Lives & Side Interests",
  wish_asked: "Question I Wish People Asked",
  private_note: "Private Matching Context",
};

export default function ProfilePage() {
  const router = useRouter();
  const [bio, setBio] = useState("");
  const [tags, setTags] = useState("");
  const [fields, setFields] = useState<ProfileField[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    const draftRaw = sessionStorage.getItem("tertius_draft_profile");
    if (draftRaw) {
      const draft = JSON.parse(draftRaw);
      setBio(draft.bio ?? "");
      setTags((draft.tags ?? []).join(", "));
      setFields(draft.fields ?? []);
      sessionStorage.removeItem("tertius_draft_profile");
      return;
    }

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
      setSavedMsg("Profile approved and versioned!");
      setTimeout(() => router.push("/availability"), 700);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <h1 className="text-xl font-semibold text-white">Review & Approve Your Profile</h1>
        <p className="mt-1 text-xs text-slate-400">
          Toggle each field between <span className="text-cyan-300">Shareable in intros</span> and{" "}
          <span className="text-fuchsia-300">Matching only</span> (code-enforced: matching-only fields never appear in another person&apos;s intro).
        </p>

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
                  <button
                    type="button"
                    onClick={() => toggleVisibility(idx)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                      f.visibility === "shareable"
                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-400/40"
                        : "bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/40"
                    }`}
                  >
                    {f.visibility === "shareable" ? "Shareable in intros" : "Matching only"}
                  </button>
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
            {saving ? "Saving..." : "Approve Profile"}
          </button>
        </form>
      </main>
    </div>
  );
}
