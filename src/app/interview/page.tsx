"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { OnboardingSteps } from "@/components/OnboardingSteps";
import { canDraftBioFromInterview } from "@/lib/domain";

/** Lightweight, safe inline markdown renderer (*italic*, **bold**, `code`) for chat bubbles. */
function renderInlineMarkdown(text: string): React.ReactNode {
  const tokens = text.split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g);
  return tokens.map((tok, i) => {
    if (tok.startsWith("**") && tok.endsWith("**") && tok.length > 4) {
      return (
        <strong key={i} className="font-semibold text-[#f0f5ff]">
          {tok.slice(2, -2)}
        </strong>
      );
    }
    if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
      return (
        <em key={i} className="italic text-[#d5e0f5]">
          {tok.slice(1, -1)}
        </em>
      );
    }
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return (
        <code key={i} className="border border-[#243154] bg-[#06080f] px-1 py-0.5 text-[12px] text-[#73daca]">
          {tok.slice(1, -1)}
        </code>
      );
    }
    return tok;
  });
}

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

const THINKING_PHRASES = [
  "Listening…",
  "Following the thread…",
  "Connecting the dots…",
  "Composing a thought…",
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
  const [streamingReply, setStreamingReply] = useState("");
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const [drafting, setDrafting] = useState(false);
  const [draftStage, setDraftStage] = useState(0);
  const [showWrapUpModal, setShowWrapUpModal] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [writeOwnBio, setWriteOwnBio] = useState(false);
  const [selfBio, setSelfBio] = useState("");
  const [selfPrivateNote, setSelfPrivateNote] = useState("");
  const [savingSelfBio, setSavingSelfBio] = useState(false);
  const [selfBioError, setSelfBioError] = useState<string | null>(null);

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
  }, [turns, sending, streamingReply]);

  useEffect(() => {
    if (!sending || streamingReply) {
      setThinkingIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setThinkingIdx((i) => (i + 1) % THINKING_PHRASES.length);
    }, 1400);
    return () => window.clearInterval(id);
  }, [sending, streamingReply]);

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
      const saveRes = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...(data.draft as Record<string, unknown>), approve: false }),
      });
      const saveData = (await saveRes.json().catch(() => ({}))) as { error?: string };
      if (!saveRes.ok) {
        throw new Error(saveData.error ?? "Could not save your drafted bio.");
      }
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
    setStreamingReply("");
    if (inputRef.current) inputRef.current.style.height = "auto";
    setTurns((prev) => [...prev, { role: "user", content: msg }]);
    setSending(true);
    try {
      const res = await fetch("/api/interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg, stream: true }),
      });

      const contentType = res.headers.get("content-type") ?? "";
      if (!res.ok) {
        const errData = contentType.includes("application/json")
          ? ((await res.json()) as { error?: string })
          : null;
        throw new Error(errData?.error ?? "Could not send message. Try again.");
      }

      let finalReply = "";
      let isDone = false;

      if (contentType.includes("text/event-stream") && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";

        const processBlock = (block: string) => {
          for (const line of block.split("\n")) {
            if (!line.startsWith("data: ")) continue;
            const payload = JSON.parse(line.slice(6)) as {
              type?: string;
              text?: string;
              reply?: string;
              done?: boolean;
              readyToDraft?: boolean;
              error?: string;
            };
            if (payload.type === "delta" && payload.text) {
              accumulated += payload.text;
              setStreamingReply(accumulated);
            } else if (payload.type === "done") {
              finalReply = payload.reply ?? accumulated;
              isDone = Boolean(payload.done || payload.readyToDraft);
            } else if (payload.type === "error") {
              throw new Error(payload.error ?? "Connection error. Try again.");
            }
          }
        };

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let sep = buffer.indexOf("\n\n");
          while (sep !== -1) {
            processBlock(buffer.slice(0, sep));
            buffer = buffer.slice(sep + 2);
            sep = buffer.indexOf("\n\n");
          }
        }
        if (buffer.trim()) processBlock(buffer);
        if (!finalReply) finalReply = accumulated;
      } else {
        const data = (await res.json()) as {
          reply?: string;
          done?: boolean;
          readyToDraft?: boolean;
        };
        finalReply = data.reply ?? "";
        isDone = Boolean(data.done || data.readyToDraft);
      }

      setStreamingReply("");
      if (isDone) {
        setSending(false);
        setShowWrapUpModal(true);
        return;
      }
      if (finalReply) {
        setTurns((prev) => [...prev, { role: "assistant", content: finalReply }]);
      }
    } catch (err) {
      setStreamingReply("");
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

  async function saveSelfAuthoredBio(e: React.FormEvent) {
    e.preventDefault();
    if (savingSelfBio) return;
    setSavingSelfBio(true);
    setSelfBioError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          selfAuthored: true,
          bio: selfBio,
          privateNote: selfPrivateNote.trim() || undefined,
          approve: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save your bio.");
      router.push("/availability");
    } catch (err) {
      setSelfBioError(err instanceof Error ? err.message : "Could not save your bio.");
      setSavingSelfBio(false);
    }
  }

  if (writeOwnBio) {
    return (
      <AppShell size="sm" top={<OnboardingSteps current={1} />}>
        <section className="pixel-panel px-5 pb-6 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="phosphor font-dos text-[28px] leading-tight text-[#e2eaf6]">
              Write your own bio
            </h1>
            <button
              type="button"
              onClick={() => setWriteOwnBio(false)}
              className="font-dos min-h-[36px] text-[16px] uppercase tracking-[0.08em] text-[#7aa2f7] hover:text-[#73daca] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#73daca]"
            >
              ← Chat instead
            </button>
          </div>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
            Skip the chat and write a few sentences in your own words. We&apos;ll keep your bio
            verbatim.
          </p>
          <form onSubmit={saveSelfAuthoredBio} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="self-bio-input"
                className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#e2eaf6]"
              >
                Your bio
              </label>
              <textarea
                id="self-bio-input"
                rows={5}
                required
                value={selfBio}
                onChange={(e) => setSelfBio(e.target.value)}
                placeholder="What you're curious about lately, what you work on, or what makes for a great coffee with you..."
                className="pixel-input mt-1.5 w-full resize-y px-3.5 py-2.5 text-[14px] leading-relaxed"
              />
            </div>
            <div>
              <label
                htmlFor="self-private-note-input"
                className="font-dos block text-[17px] uppercase tracking-[0.08em] text-[#8c9bb8]"
              >
                Private note for Tertius (optional)
              </label>
              <textarea
                id="self-private-note-input"
                rows={2}
                value={selfPrivateNote}
                onChange={(e) => setSelfPrivateNote(e.target.value)}
                placeholder="Never shared with matches — e.g. who you'd love to meet or anything to keep in mind"
                className="pixel-input mt-1.5 w-full resize-y px-3.5 py-2.5 text-[13.5px] leading-relaxed"
              />
            </div>
            {selfBioError && (
              <p role="alert" className="font-dos text-[17px] text-[#e08289]">
                {selfBioError}
              </p>
            )}
            <button
              type="submit"
              disabled={savingSelfBio || selfBio.trim().length < 10}
              className="pixel-btn px-4"
            >
              {savingSelfBio ? "Saving..." : "Save bio & continue"}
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
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h1 className="phosphor font-dos text-[28px] leading-none text-[#e2eaf6]">
              Chat with Tertius
            </h1>
            <div className="flex items-center gap-3">
              {canDraftBioFromInterview(turns.filter((t) => t.role === "user").length) ? (
                <button
                  type="button"
                  disabled={sending || drafting}
                  onClick={() => void runDraftAndNavigate()}
                  className="font-dos text-[15px] uppercase tracking-[0.08em] text-[#73daca] hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#73daca] disabled:opacity-40"
                >
                  Draft my bio →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setWriteOwnBio(true)}
                  className="font-dos text-[15px] uppercase tracking-[0.08em] text-[#7aa2f7] hover:text-[#73daca] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#73daca]"
                >
                  Write my own bio →
                </button>
              )}
            </div>
          </div>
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
            <p className="whitespace-pre-wrap">
              {t.role === "assistant" ? renderInlineMarkdown(t.content) : t.content}
            </p>
          </div>
        ))}

        {sending && streamingReply && (
          <div className="pixel-card max-w-[90%] px-4 py-3 text-[13.5px] leading-[1.6] text-[#e2eaf6]">
            <p className="font-dos mb-1 text-[14px] uppercase tracking-[0.12em] text-[#73daca]">
              Tertius
            </p>
            <p className="whitespace-pre-wrap">
              {renderInlineMarkdown(streamingReply)}
              <span
                aria-hidden="true"
                className="ml-0.5 inline-block h-[13px] w-[7px] translate-y-[2px] animate-pulse bg-[#73daca]"
              />
            </p>
          </div>
        )}

        {sending && !streamingReply && (
          <div className="pixel-card inline-flex items-center gap-2.5 px-4 py-3 font-dos text-[18px] tracking-[0.06em] text-[#8c9bb8]">
            <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#73daca]" />
            <span>{THINKING_PHRASES[thinkingIdx]}</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {showWrapUpModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="wrap-up-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070e]/80 p-4 backdrop-blur-sm"
        >
          <div className="pixel-panel w-full max-w-md space-y-4 px-5 pb-5 pt-5 sm:px-6">
            <span className="pixel-chip pixel-chip-mint">Ready to draft</span>
            <h2
              id="wrap-up-title"
              className="phosphor font-dos text-[26px] leading-tight text-[#e2eaf6]"
            >
              Draft your bio now?
            </h2>
            <p className="text-[13px] leading-relaxed text-[#8c9bb8]">
              Tertius has plenty to write your bio—or stay in chat if there&apos;s anything else
              you&apos;d like to add. You can also jump back to this chat before approving your bio.
            </p>
            <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setShowWrapUpModal(false);
                  void runDraftAndNavigate();
                }}
                className="pixel-btn flex-1 px-4"
              >
                Draft my bio →
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowWrapUpModal(false);
                  requestAnimationFrame(() => inputRef.current?.focus());
                }}
                className="pixel-btn-secondary flex-1 px-4"
              >
                Keep chatting
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
