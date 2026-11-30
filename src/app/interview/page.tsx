"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { OnboardingSteps } from "@/components/OnboardingSteps";

interface Turn {
  id?: number;
  role: "user" | "assistant";
  content: string;
}

const DRAFT_STAGES = [
  "Reading back the thread of your conversation…",
  "Finding the unexpected angles worth sharing…",
  "Writing your bio and private matching notes…",
];

export default function InterviewPage() {
  const router = useRouter();
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [needsBasics, setNeedsBasics] = useState(false);
  const [teamOptions, setTeamOptions] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [team, setTeam] = useState("");
  const [email, setEmail] = useState("");
  const [savingBasics, setSavingBasics] = useState(false);
  const [basicsError, setBasicsError] = useState<string | null>(null);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [draftStage, setDraftStage] = useState(0);
  const [chatError, setChatError] = useState<string | null>(null);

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
        if (Array.isArray(d.teams)) setTeamOptions(d.teams);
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
                "Good to meet you. This only takes a couple of minutes—just say whenever you'd like to wrap up, and I'll put together your bio. What's something you've been genuinely curious about lately, at work or outside it?",
            },
          ]);
        } else {
          setTurns(d.turns);
        }
      });
  }, [router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, sending]);

  useEffect(() => {
    if (!drafting) return;
    setDraftStage(0);
    const t1 = window.setTimeout(() => setDraftStage(1), 1600);
    const t2 = window.setTimeout(() => setDraftStage(2), 3600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [drafting]);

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

  async function runDraftAndNavigate() {
    setDrafting(true);
    setChatError(null);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ generateDraft: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.draft) throw new Error(data.error ?? "Could not draft bio.");
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(data.draft as Record<string, unknown>), approve: false }),
      });
      router.push("/profile");
    } catch (err) {
      setDrafting(false);
      setChatError(err instanceof Error ? err.message : "Could not draft bio. Try again.");
    }
  }

  function handleInputChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    const el = e.target;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }

  function handleComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(e);
    }
  }

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || sending || drafting) return;
    const msg = input.trim();
    setChatError(null);
    setInput("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setTurns((prev) => [...prev, { role: "user", content: msg }]);
    setSending(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not send message. Try again.");
      if (data.reply) {
        setTurns((prev) => [...prev, { role: "assistant", content: data.reply }]);
      }
      if (data.done || data.readyToDraft) {
        setSending(false);
        window.setTimeout(() => {
          void runDraftAndNavigate();
        }, 900);
        return;
      }
    } catch (err) {
      setTurns((prev) => prev.slice(0, -1));
      setInput(msg);
      setChatError(err instanceof Error ? err.message : "Connection error. Try again.");
    } finally {
      setSending(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }

  if (drafting) {
    const pct = draftStage === 0 ? "32%" : draftStage === 1 ? "68%" : "92%";
    return (
      <AppShell size="sm" top={<OnboardingSteps current={1} />}>
        <div className="flex min-h-full flex-col justify-center py-4">
          <section className="pixel-panel space-y-4 px-5 pb-6 pt-6 sm:px-6">
            <span className="pixel-chip pixel-chip-mint">Drafting bio</span>
            <h1 className="phosphor font-dos text-[30px] leading-tight text-[#e2eaf6]">
              Tertius is writing your bio
            </h1>
            <p className="text-[13px] leading-relaxed text-[#8c9bb8]">
              {DRAFT_STAGES[draftStage]}
            </p>
            <div className="h-2.5 w-full border border-[#243154] bg-[#06080f] p-0.5">
              <div
                className="h-full bg-[#7aa2f7] transition-all duration-700"
                style={{ width: pct }}
              />
            </div>
            <p className="font-dos text-[16px] tracking-[0.06em] text-[#5c6c8a]">
              Step 0{draftStage + 1} / 03 · You can edit every word next.
            </p>
          </section>
        </div>
      </AppShell>
    );
  }

  if (needsBasics) {
    return (
      <AppShell top={<OnboardingSteps current={1} />}>
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">Quick intro</h1>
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
                autoComplete="name"
                enterKeyHint="next"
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
                  autoComplete="organization-title"
                  enterKeyHint="next"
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
                <select
                  id="team-input"
                  required
                  value={team}
                  onChange={(e) => setTeam(e.target.value)}
                  className={`pixel-input pixel-select mt-1.5 px-3.5 text-base ${
                    team === "" ? "!text-[#5c6c8a]" : ""
                  }`}
                >
                  <option value="" disabled className="bg-[#06080f] text-[#5c6c8a]">
                    Select a team
                  </option>
                  {teamOptions.map((t) => (
                    <option key={t} value={t} className="bg-[#06080f] text-[#e2eaf6]">
                      {t}
                    </option>
                  ))}
                </select>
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
                inputMode="email"
                autoComplete="email"
                enterKeyHint="done"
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
      </AppShell>
    );
  }

  return (
    <AppShell
      top={
        <div>
          <OnboardingSteps current={1} />
          <h1 className="phosphor font-dos text-[28px] leading-none text-[#e2eaf6]">
            Chat with Tertius
          </h1>
          <p className="mt-1 text-[12px] leading-relaxed text-[#8c9bb8]">
            Private 2-minute chat. Say &ldquo;let&apos;s wrap up&rdquo; anytime, or let Tertius
            tell you when it has enough.
          </p>
        </div>
      }
      footer={
        <div className="space-y-2">
          {chatError && (
            <p role="alert" className="font-dos text-[16px] text-[#e08289]">
              {chatError}
            </p>
          )}
          <form onSubmit={sendMessage} className="flex items-end gap-2.5">
            <textarea
              ref={inputRef}
              rows={1}
              enterKeyHint="send"
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleComposerKeyDown}
              placeholder="Write a reply..."
              className="pixel-input app-scroll min-w-0 flex-1 resize-none px-3.5 py-2.5 text-base leading-snug"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="pixel-btn pixel-btn-compact shrink-0"
            >
              Send
            </button>
          </form>
        </div>
      }
    >
      <div className="space-y-3 pb-2">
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
        <div ref={bottomRef} />
      </div>
    </AppShell>
  );
}
