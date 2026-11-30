"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { OnboardingSteps } from "@/components/OnboardingSteps";

interface Turn {
  id?: number;
  role: "user" | "assistant";
  content: string;
}

export default function InterviewPage() {
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [needsBasics, setNeedsBasics] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [team, setTeam] = useState("");
  const [email, setEmail] = useState("");
  const [savingBasics, setSavingBasics] = useState(false);
  const [basicsError, setBasicsError] = useState<string | null>(null);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [chatDone, setChatDone] = useState(false);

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
        if (d.needsBasics) {
          setNeedsBasics(true);
          setName(d.person?.name ?? "");
          setRole(d.person?.role ?? "");
          setTeam(d.person?.team ?? "");
          if (d.person?.email && !d.person.email.endsWith("@pending.tertius.local")) {
            setEmail(d.person.email);
          }
        }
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

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, sending, chatDone]);

  async function saveBasics(e: React.FormEvent) {
    e.preventDefault();
    setBasicsError(null);
    setSavingBasics(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          role,
          team,
          ...(email.trim() ? { email: email.trim() } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save details");
      setNeedsBasics(false);
    } catch (err) {
      setBasicsError(err instanceof Error ? err.message : "Error saving details");
    } finally {
      setSavingBasics(false);
    }
  }

  async function persistDraft(draft: unknown) {
    // Persist unapproved draft directly to Postgres via /api/profile so refresh never loses it
    await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...(draft as Record<string, unknown>), approve: false }),
    });
  }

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
      if (data.done && data.draft) {
        await persistDraft(data.draft);
        setChatDone(true);
      }
    } finally {
      setSending(false);
    }
  }

  async function finishEarly() {
    setDrafting(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generateDraft: true }),
      });
      const data = await res.json();
      if (data.draft) {
        await persistDraft(data.draft);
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
        <OnboardingSteps current={1} />

        {needsBasics ? (
          <section className="rounded-2xl border border-white/10 bg-slate-900/80 p-6">
            <h1 className="text-lg font-semibold text-white">Quick Intro</h1>
            <p className="mt-1 text-xs text-slate-400">
              Just the basics so Tertius knows who you are and never matches you with your own team.
            </p>
            <form onSubmit={saveBasics} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300">Your Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-300">Role</label>
                  <input
                    type="text"
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Product Designer"
                    className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300">Team</label>
                  <input
                    type="text"
                    required
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                    placeholder="Design"
                    className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">
                  Email <span className="text-slate-500">(optional)</span>
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@company.com"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-black/50 px-3.5 py-2 text-sm text-white outline-none focus:border-cyan-400"
                />
              </div>
              {basicsError && <p className="text-xs text-rose-400">{basicsError}</p>}
              <button
                type="submit"
                disabled={savingBasics}
                className="w-full rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
              >
                {savingBasics ? "Saving..." : "Start Chat with Tertius →"}
              </button>
            </form>
          </section>
        ) : (
          <>
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h1 className="text-lg font-semibold text-white">Chat with Tertius</h1>
                <p className="text-xs text-slate-400">
                  Private 2-minute chat. Tertius wraps up automatically and drafts your editable bio.
                </p>
              </div>
              {!chatDone && turns.filter((t) => t.role === "user").length >= 1 && (
                <button
                  onClick={finishEarly}
                  disabled={drafting}
                  className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 disabled:opacity-40"
                >
                  {drafting ? "Drafting..." : "Finish Early →"}
                </button>
              )}
            </div>

            <div className="flex-1 space-y-3 pb-28">
              {turns.map((t, idx) => (
                <div
                  key={idx}
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    t.role === "assistant"
                      ? "border border-fuchsia-500/20 bg-slate-900/90 text-slate-100"
                      : "ml-auto border border-fuchsia-400/30 bg-fuchsia-600/30 text-white"
                  }`}
                >
                  {t.content}
                </div>
              ))}

              {sending && (
                <div className="max-w-[60%] rounded-2xl border border-fuchsia-500/20 bg-slate-900/70 px-4 py-3 text-xs text-slate-400">
                  Tertius is thinking…
                </div>
              )}

              {chatDone && (
                <div className="rounded-2xl border border-cyan-400/40 bg-cyan-500/10 p-4">
                  <p className="text-sm font-semibold text-cyan-200">
                    Your bio & profile draft is ready
                  </p>
                  <p className="mt-1 text-xs text-slate-300">
                    Review it, edit any line in your own voice, and choose what&apos;s shareable vs. matching-only.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => router.push("/profile")}
                      className="rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-600 px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                    >
                      Review & Edit Your Bio →
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatDone(false)}
                      className="text-xs text-slate-400 hover:text-slate-200"
                    >
                      Add one more thought
                    </button>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {!chatDone && (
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
            )}
          </>
        )}
      </main>
    </div>
  );
}
