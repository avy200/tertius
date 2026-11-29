"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";

export default function FeedbackPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const router = useRouter();
  const [spark, setSpark] = useState<number>(4);
  const [whoElse, setWhoElse] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matchId,
        spark,
        whoElse: whoElse
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        note: note.trim() || undefined,
      }),
    });
    setSaving(false);
    router.push("/home");
  }

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-8">
        <form onSubmit={submit} className="space-y-6 rounded-2xl border border-white/15 bg-slate-900/80 p-6">
          <div>
            <h1 className="text-xl font-semibold text-white">Did anything spark?</h1>
            <p className="mt-1 text-xs text-slate-400">
              Two quick taps help Tertius tune future matches. Never shared with anyone.
            </p>
          </div>

          <div className="flex justify-between gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setSpark(n)}
                className={`flex-1 rounded-xl py-3 text-base font-bold transition ${
                  spark === n
                    ? "bg-fuchsia-600 text-white"
                    : "border border-white/15 bg-black/40 text-slate-300 hover:border-white/30"
                }`}
              >
                {n}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Who else should either of you meet? (optional)
            </label>
            <input
              type="text"
              value={whoElse}
              onChange={(e) => setWhoElse(e.target.value)}
              placeholder="Names or roles, comma-separated"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Anything else for Tertius? (optional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 py-3 text-sm font-semibold text-white"
          >
            {saving ? "Sending..." : "Submit Feedback"}
          </button>
        </form>
      </main>
    </div>
  );
}
