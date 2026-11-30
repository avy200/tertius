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
    <div className="font-dos-mono min-h-screen bg-[#06080f]">
      <NavBar />
      <main className="mx-auto flex max-w-2xl flex-col px-4 py-6 sm:px-5">
        <OnboardingSteps current={1} />

        {needsBasics ? (
          <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
            <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
              Quick intro
            </h1>
            <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
              Just the basics so Tertius knows who you are and never pairs you with your own team.
            </p>
            <form onSubmit={saveBasics} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="name-input"
                  className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
                >
                  Your name
                </label>
                <input
                  id="name-input"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Rivera"
                  className="pixel-input mt-1.5 px-3.5 text-base"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="role-input"
                    className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
                  >
                    Role
                  </label>
                  <input
                    id="role-input"
                    type="text"
                    required
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Product Designer"
                    className="pixel-input mt-1.5 px-3.5 text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="team-input"
                    className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
                  >
                    Team
                  </label>
                  <input
                    id="team-input"
                    type="text"
                    required
                    value={team}
                    onChange={(e) => setTeam(e.target.value)}
                    placeholder="Design"
                    className="pixel-input mt-1.5 px-3.5 text-base"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="email-input"
                  className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
                >
                  Email <span className="text-[#5c6c8a]">(optional)</span>
                </label>
                <input
                  id="email-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.example"
                  className="pixel-input mt-1.5 px-3.5 text-base"
                />
              </div>
              {basicsError && (
                <p role="alert" className="font-dos text-[17px] text-[#e08289]">
                  {basicsError}
                </p>
              )}
              <button type="submit" disabled={savingBasics} className="pixel-btn px-4">
                {savingBasics ? "Saving..." : "Start chat with Tertius"}
              </button>
            </form>
          </section>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
                  Chat with Tertius
                </h1>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  Private 2-minute chat. Tertius wraps up automatically and drafts your editable
                  bio.
                </p>
              </div>
              {!chatDone && turns.filter((t) => t.role === "user").length >= 1 && (
                <button
                  onClick={finishEarly}
                  disabled={drafting}
                  className="pixel-btn-secondary shrink-0 px-3.5"
                >
                  {drafting ? "Drafting..." : "Finish early"}
                </button>
              )}
            </div>

            <div className="flex-1 space-y-3 pb-28">
              {turns.map((t, idx) => (
                <div
                  key={idx}
                  className={`max-w-[90%] px-4 py-3 text-[13.5px] leading-[1.6] ${
                    t.role === "assistant"
                      ? "pixel-card text-[#e2eaf6]"
                      : "ml-auto border border-[#7aa2f7]/50 bg-[#7aa2f7]/14 text-[#e2eaf6]"
                  }`}
                >
                  <p className="font-dos mb-1 text-[14px] uppercase tracking-[0.12em] text-[#73daca]">
                    {t.role === "assistant" ? "Tertius" : "You"}
                  </p>
                  <p className="whitespace-pre-wrap">{t.content}</p>
                </div>
              ))}

              {sending && (
                <div className="pixel-card max-w-[65%] px-4 py-3 font-dos text-[18px] tracking-[0.06em] text-[#8c9bb8]">
                  Tertius is thinking…
                </div>
              )}

              {chatDone && (
                <div className="pixel-panel px-5 pb-5 pt-6">
                  <span className="pixel-chip pixel-chip-mint">Draft ready</span>
                  <h2 className="phosphor font-dos mt-2 text-[26px] leading-tight text-[#e2eaf6]">
                    Your bio &amp; profile draft is ready
                  </h2>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                    Review it, edit any line in your own voice, and choose what&apos;s shareable vs.
                    matching-only.
                  </p>
                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <button
                      type="button"
                      onClick={() => router.push("/profile")}
                      className="pixel-btn px-5 sm:w-auto"
                    >
                      Review &amp; edit bio
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatDone(false)}
                      className="pixel-link min-h-[44px] px-2"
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
                className="fixed bottom-0 left-0 right-0 z-10 border-t-2 border-[#243154] bg-[#06080f]/95 p-3 backdrop-blur-md"
              >
                <div className="mx-auto flex max-w-2xl gap-2.5">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Reply to Tertius..."
                    className="pixel-input flex-1 px-3.5 text-base"
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="pixel-btn w-auto shrink-0 px-5"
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
