"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";

export default function FeedbackPage() {
  const { matchId } = useParams<{ matchId: string }>();
  const router = useRouter();
  const [spark, setSpark] = useState<number>(4);
  const [whoElse, setWhoElse] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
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
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Could not save feedback. Try again.");
      }
      router.push("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save feedback.");
      setSaving(false);
    }
  }

  return (
    <AppShell size="sm">
      <div className="flex min-h-full flex-col justify-center py-2">
        <form onSubmit={submit} className="pixel-panel space-y-5 px-5 pb-5 pt-6 sm:px-6">
          <div>
            <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
              Did anything spark?
            </h1>
            <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
              Two quick taps help Tertius tune future matches. Never shared with anyone.
            </p>
          </div>

          <div>
            <div className="flex justify-between gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={spark === n}
                  onClick={() => setSpark(n)}
                  className={`font-dos min-h-[48px] flex-1 border text-[24px] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca] ${
                    spark === n
                      ? "border-[#7aa2f7] bg-[#7aa2f7] text-[#070a14]"
                      : "border-[#243154] bg-[#06080f]/80 text-[#8c9bb8] hover:border-[#7aa2f7]/60 hover:text-[#e2eaf6]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between font-dos text-[14px] uppercase tracking-[0.08em] text-[#5c6c8a]">
              <span>1 · Flat</span>
              <span>5 · Electric</span>
            </div>
          </div>

          <div>
            <label
              htmlFor="who-else-input"
              className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
            >
              Who else should either of you meet? (optional)
            </label>
            <input
              id="who-else-input"
              type="text"
              enterKeyHint="next"
              value={whoElse}
              onChange={(e) => setWhoElse(e.target.value)}
              placeholder="Names or roles, comma-separated"
              className="pixel-input mt-2 px-3.5 text-base"
            />
          </div>

          <div>
            <label
              htmlFor="note-input"
              className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
            >
              Anything else for Tertius? (optional)
            </label>
            <textarea
              id="note-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="pixel-input mt-2 px-3.5 py-2 text-[14px]"
            />
          </div>

          {error && (
            <p role="alert" className="font-dos text-[17px] text-[#e08289]">
              {error}
            </p>
          )}

          <button type="submit" disabled={saving} className="pixel-btn px-4">
            {saving ? "Sending..." : "Submit feedback"}
          </button>
        </form>
      </div>
    </AppShell>
  );
}
