"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { getMeetingPhase, type MatchStatus } from "@/lib/domain";

interface MeData {
  person: { id: string; name: string; role: string; team: string; phone?: string; status: string };
  profile: { version: number; approvedAt: string | null } | null;
  availabilityRules: Array<{ weekday: number; startLocal: string; endLocal: string }>;
  calendar?: {
    configured: boolean;
    connected: boolean;
    googleEmail: string | null;
    syncStatus: "connected" | "revoked" | "error" | null;
  };
  activeProposal: {
    id: string;
    slotLabel: string;
    myDecision: string;
  } | null;
  matches: Array<{
    id: string;
    status: MatchStatus;
    trioOrigin: string;
    slotUtc: string | null;
    slotLabel: string | null;
    cafe: { name: string; address: string } | null;
  }>;
}

const STAGE_LABELS: Record<string, string> = {
  queued: "Queued — starting Tertius…",
  snapshot: "Reading the room & availability…",
  pass1: "Pass 1 · Finding cross-team bridges…",
  slots: "Computing 45-min calendar overlaps…",
  pass2: "Pass 2 · Selecting slots & grounding quotes…",
  executing: "Validating invariants & sending invites…",
  done: "Wrapping up…",
};

function getGreeting(firstName: string): string {
  const hour = new Date().getHours();
  if (hour < 12) return `Good morning, ${firstName}`;
  if (hour < 17) return `Good afternoon, ${firstName}`;
  return `Evening, ${firstName}`;
}

export default function HomePage() {
  const router = useRouter();
  const [data, setData] = useState<MeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeRunId, setActiveRunId] = useState<string | null>(null);
  const [runStage, setRunStage] = useState<string>("queued");
  const [matchRunMsg, setMatchRunMsg] = useState<string | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const runningMatch = activeRunId !== null;

  async function loadMe(): Promise<MeData | null> {
    const r = await fetch("/api/me");
    if (r.status === 401) {
      router.push("/");
      return null;
    }
    const d = (await r.json()) as MeData | null;
    if (d) setData(d);
    return d;
  }

  useEffect(() => {
    loadMe()
      .then(async (me) => {
        if (me?.profile?.approvedAt && me.person.status === "active") {
          const r = await fetch("/api/demo/run-match").catch(() => null);
          const body = r?.ok ? await r.json().catch(() => null) : null;
          if (body?.run?.status === "running") {
            setActiveRunId(body.run.id);
            setRunStage(body.run.stage ?? "queued");
          }
        }
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  useEffect(() => {
    if (!activeRunId) return;
    let cancelled = false;

    const poll = async () => {
      try {
        const res = await fetch(`/api/demo/run-match?runId=${encodeURIComponent(activeRunId)}`);
        if (!res.ok || cancelled) return;
        const body = await res.json();
        const run = body?.run;
        if (!run || cancelled) return;

        if (run.stage) setRunStage(run.stage);

        if (run.status === "completed") {
          setActiveRunId(null);
          const refreshed = await loadMe();
          if (refreshed?.activeProposal) {
            setMatchRunMsg("Match found — your invite is ready below.");
          } else {
            setMatchRunMsg(
              "Tertius read the room and held your spot for now — add a few more coffee windows or a curiosity in Bio and try again."
            );
          }
        } else if (run.status === "failed") {
          setActiveRunId(null);
          setMatchRunMsg(run.error ?? "Matching run failed");
        }
      } catch {
        // Transient mobile network blip — next poll tick or visibility resume will recover
      }
    };

    const interval = window.setInterval(poll, 2500);
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRunId]);

  async function triggerDemoMatch() {
    setMatchRunMsg(null);
    setRunStage("queued");
    try {
      const res = await fetch("/api/demo/run-match", { method: "POST" });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.runId) {
        throw new Error(body.error ?? "Could not start matching run");
      }
      setRunStage(body.stage ?? "queued");
      setActiveRunId(body.runId);
    } catch (err) {
      setMatchRunMsg(err instanceof Error ? err.message : "Could not start matching run");
    }
  }

  async function cancelMatchFromHome(matchId: string) {
    setCancellingId(matchId);
    try {
      const res = await fetch(`/api/matches/${matchId}/cancel`, { method: "POST" });
      if (res.ok) {
        setConfirmCancelId(null);
        await loadMe();
      }
    } finally {
      setCancellingId(null);
    }
  }

  if (loading || !data) {
    return (
      <AppShell>
        <p className="font-dos p-10 text-center text-[20px] tracking-[0.08em] text-[#8c9bb8]">
          Loading your salon…
        </p>
      </AppShell>
    );
  }

  const firstName = data.person.name ? data.person.name.split(" ")[0] : "there";
  const needsProfile = !data.profile?.approvedAt;
  const hasCalendar = Boolean(data.calendar?.connected);
  const hasManualHours = data.availabilityRules.length > 0;
  const needsHours = !hasCalendar && !hasManualHours;
  const isPaused = data.person.status === "paused";
  const hasUpcomingMatch = data.matches.some(
    (m) => getMeetingPhase(m.status, Date.now(), m.slotUtc ? Date.parse(m.slotUtc) : 0) === "upcoming"
  );
  const isReadyAndQuiet =
    !isPaused && !needsProfile && !needsHours && !data.activeProposal && data.matches.length === 0;

  return (
    <AppShell backdrop>
      <div className="space-y-4 pt-2 pb-2 sm:pt-4">
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <h1 className="phosphor font-dos text-[32px] leading-none text-[#e2eaf6] sm:text-[36px]">
            {getGreeting(firstName)}
          </h1>

          <p className="mt-3 text-pretty text-[13px] leading-[1.6] text-[#8c9bb8]">
            {isPaused
              ? "You’re stepped out for now. Whenever you’re ready for another table, unpause in Settings."
              : needsProfile
                ? "Start with a short chat so Tertius can get a feel for your world and draft your bio."
                : needsHours
                  ? "Connect your Google Calendar or pick a few coffee windows so Tertius knows when you can slip out."
                  : data.activeProposal
                    ? "A table is lined up. Accept or nudge the time—names stay private until everyone’s in."
                    : "You’re in the room. Tertius is quietly reading the field—when the right 45 minutes lines up, one text will find you."}
          </p>

          {(needsProfile || needsHours) && !isPaused && (
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              {needsProfile && (
                <Link
                  href="/interview"
                  className="pixel-btn inline-flex items-center justify-center px-5 sm:w-auto"
                >
                  Start chat
                </Link>
              )}
              {needsHours && (
                <Link href="/availability" className="pixel-btn-secondary px-5">
                  Set coffee hours
                </Link>
              )}
            </div>
          )}

          {isPaused && (
            <div className="mt-5">
              <Link href="/settings" className="pixel-btn-secondary px-5">
                Open Settings
              </Link>
            </div>
          )}

          {isReadyAndQuiet && (
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#1e2a4a]/80 pt-3.5 text-[11.5px] text-[#5c6c8a]">
              <span className="inline-flex items-center gap-2 text-[#73daca]/90">
                <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#73daca]" />
                {hasCalendar ? "Calendar live" : "Coffee hours set"}
              </span>
              <span>Nothing on the books yet</span>
            </div>
          )}

          {!isPaused &&
            !needsProfile &&
            !needsHours &&
            ((!data.activeProposal && !hasUpcomingMatch) || runningMatch) && (
            <div className="mt-4 border-t border-[#1e2a4a]/80 pt-3.5">
              <button
                type="button"
                onClick={triggerDemoMatch}
                disabled={runningMatch}
                className="pixel-btn-secondary w-full px-4 text-[#73daca] sm:w-auto"
              >
                {runningMatch ? "Running matching…" : "Run matching now (demo)"}
              </button>
              {runningMatch && (
                <p className="mt-2 flex items-center gap-2 text-[11.5px] text-[#73daca]/90">
                  <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#73daca]" />
                  <span>{STAGE_LABELS[runStage] ?? "Running matching…"}</span>
                </p>
              )}
              {matchRunMsg && !runningMatch && (
                <p className="mt-2 text-[12px] text-[#8c9bb8]">{matchRunMsg}</p>
              )}
            </div>
          )}
        </section>

        {data.activeProposal && (
          <section className="pixel-card p-5 sm:p-6">
            <h2 className="phosphor font-dos text-[26px] leading-tight text-[#e2eaf6]">
              {data.activeProposal.slotLabel} · 45 min
            </h2>
            {data.activeProposal.myDecision === "accepted" ? (
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#73daca]">
                You&apos;re in — waiting on the other side to confirm. We&apos;ll text you once
                it&apos;s locked in.
              </p>
            ) : (
              <>
                <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                  New coffee invite waiting for your response.
                </p>
                <Link
                  href={`/proposal/${data.activeProposal.id}`}
                  className="pixel-btn mt-4 inline-flex items-center justify-center px-5 sm:w-auto"
                >
                  Respond to invite
                </Link>
              </>
            )}
          </section>
        )}

        {data.matches.length > 0 && (
          <section className="pixel-card p-5 sm:p-6">
            <h2 className="font-dos text-[20px] uppercase tracking-[0.12em] text-[#73daca]">
              On the books
            </h2>
            <ul className="mt-3.5 space-y-3">
              {data.matches.map((m) => {
                const slotMs = m.slotUtc ? Date.parse(m.slotUtc) : 0;
                const phase = getMeetingPhase(m.status, Date.now(), slotMs);
                return (
                  <li
                    key={m.id}
                    className="flex flex-col gap-3 border border-[#243154] bg-[#06080f]/80 p-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`pixel-chip ${
                            phase === "upcoming" ? "pixel-chip-mint" : "pixel-chip-amber"
                          }`}
                        >
                          {phase === "upcoming" ? "Upcoming" : "Completed"}
                        </span>
                        <span className="font-dos text-[15px] uppercase tracking-[0.08em] text-[#8c9bb8]">
                          {m.trioOrigin === "pair" ? "Pair" : "Trio"}
                        </span>
                      </div>
                      <p className="font-dos mt-1.5 text-[21px] leading-tight text-[#e2eaf6]">
                        {m.slotLabel ?? "Scheduled"}
                      </p>
                      <p className="mt-1 text-[12px] text-[#8c9bb8]">
                        {m.cafe ? `${m.cafe.name} (${m.cafe.address})` : "Herald Square"}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#1e2a4a]/70 pt-3">
                      <Link href={`/match/${m.id}`} className="pixel-btn-secondary px-4">
                        Intro
                      </Link>
                      {phase === "upcoming" ? (
                        confirmCancelId === m.id ? (
                          <>
                            <button
                              type="button"
                              disabled={cancellingId === m.id}
                              onClick={() => cancelMatchFromHome(m.id)}
                              className="pixel-btn-danger px-3"
                            >
                              {cancellingId === m.id ? "Cancelling…" : "Confirm cancel"}
                            </button>
                            <button
                              type="button"
                              disabled={cancellingId === m.id}
                              onClick={() => setConfirmCancelId(null)}
                              className="pixel-link min-h-[44px] px-2"
                            >
                              Keep
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(m.id)}
                            className="pixel-btn-secondary px-4 text-[#8c9bb8] hover:text-[#e08289]"
                          >
                            Cancel
                          </button>
                        )
                      ) : phase === "completed" ? (
                        <Link href={`/feedback/${m.id}`} className="pixel-btn-secondary px-4 text-[#73daca]">
                          Feedback
                        </Link>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
