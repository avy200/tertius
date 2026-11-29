"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";

interface Turn {
  id?: number;
  role: "user" | "assistant";
  content: string;
}

export default function InterviewPage() {
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);

  useEffect(() => {
    fetch("/api/interview")
      .then((r) => {
        if (r.status === 401) {
          router.push("/");
          return null;
        }
        return r.json();
      })
      .then((d) => {
        if (!d) return;
        if (d.turns.length === 0) {
          setTurns([
            {
              role: "assistant",
              content:
                "Welcome. Skip the résumé—what's a problem you're chewing on right now that you haven't quite cracked yet?",
            },
          ]);
        } else {
          setTurns(d.turns);
        }
      });
  }, [router]);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const msg = input.trim();
    setInput("");
    setTurns((prev) => [...prev, { role: "user", content: msg }]);
    setSending(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      if (data.reply) {
        setTurns((prev) => [...prev, { role: "assistant", content: data.reply }]);
      }
    } finally {
      setSending(false);
    }
  }

  async function generateDraft() {
    setDrafting(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generateDraft: true }),
      });
      const data = await res.json();
      if (data.draft) {
        sessionStorage.setItem("tertius_draft_profile", JSON.stringify(data.draft));
        router.push("/profile");
      }
    } finally {
      setDrafting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto flex max-w-2xl flex-col px-4 py-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-white">Interview with Tertius</h1>
            <p className="text-xs text-slate-400">
              Transcripts are private and never shown to anyone. You edit & approve every word.
            </p>
          </div>
          <button
            onClick={generateDraft}
            disabled={drafting || turns.filter((t) => t.role === "user").length < 1}
            className="rounded-lg border border-cyan-400/60 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:opacity-40"
          >
            {drafting ? "Drafting..." : "Draft My Profile →"}
          </button>
        </div>

        <div className="flex-1 space-y-3 pb-24">
          {turns.map((t, idx) => (
            <div
              key={idx}
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                t.role === "assistant"
                  ? "bg-slate-900/90 text-slate-100 border border-fuchsia-500/20"
                  : "ml-auto bg-fuchsia-600/30 text-white border border-fuchsia-400/30"
              }`}
            >
              {t.content}
            </div>
          ))}
        </div>

        <form
          onSubmit={sendMessage}
          className="fixed bottom-0 left-0 right-0 border-t border-white/10 bg-[#0c0618]/95 p-3 backdrop-blur-md"
        >
          <div className="mx-auto flex max-w-2xl gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Reply to Tertius..."
              className="flex-1 rounded-lg border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="rounded-lg bg-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-fuchsia-500 disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
