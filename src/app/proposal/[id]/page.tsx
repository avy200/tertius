"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";

const CONFIRM_STEPS = [
  "Locking in your time…",
  "Assigning a Herald Square cafe…",
  "Writing your personal intro note…",
];

export default function ProposalPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [slotLabel, setSlotLabel] = useState<string | null>(null);
  const [myDecision, setMyDecision] = useState<string>("pending");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [promptHours, setPromptHours] = useState(false);
  const [busyAction, setBusyAction] = useState<"accept" | "other_time" | "pass" | null>(null);
  const [confirmStage, setConfirmStage] = useState(0);

  const busy = busyAction !== null;

  useEffect(() => {
    if (busyAction !== "accept") {
      setConfirmStage(0);
      return;
    }
    const t1 = window.setTimeout(() => setConfirmStage(1), 1800);
    const t2 = window.setTimeout(() => setConfirmStage(2), 4200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [busyAction]);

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
        if (!d) return;
        if (d.activeProposal && d.activeProposal.id === id) {
          setSlotLabel(d.activeProposal.slotLabel);
          setMyDecision(d.activeProposal.myDecision);
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  async function act(action: "accept" | "other_time" | "pass") {
    setBusyAction(action);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch(`/api/proposals/${id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not save response.");

      if (data.confirmed) {
        router.push(`/match/${data.matchId}`);
        return;
      }
      if (data.promptUpdateWindows) {
        setPromptHours(true);
        setMessage(
          "Those times didn't work—update your weekly windows and Tertius will find a fresh slot."
        );
      } else if (data.nextSlotLabel) {
        setSlotLabel(data.nextSlotLabel);
        setMyDecision("pending");
        setMessage(`New slot offered: ${data.nextSlotLabel}.`);
      } else if (action === "accept") {
        setMyDecision("accepted");
        setMessage(
          "You're in — waiting on the other side to confirm. We'll text you as soon as it's locked in."
        );
      } else if (action === "pass") {
        setMyDecision("passed");
        setMessage(
          "No problem — we'll find another match next round."
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save response.");
    } finally {
      setBusyAction(null);
    }
  }

  if (busyAction === "accept") {
    const pct = confirmStage === 0 ? "30%" : confirmStage === 1 ? "64%" : "92%";
    return (
      <AppShell size="sm">
        <div className="flex min-h-full flex-col justify-center py-4">
          <section className="pixel-panel space-y-4 px-5 pb-6 pt-6 sm:px-6">
            <span className="pixel-chip pixel-chip-mint">Confirming chat</span>
            <h1 className="phosphor font-dos text-[30px] leading-tight text-[#e2eaf6]">
              Preparing your introduction
            </h1>
            <p className="text-[12.5px] leading-relaxed text-[#8c9bb8]">
              Locking in {slotLabel ?? "your slot"}, picking a Herald Square cafe, and writing a
              short intro note for both of you.
            </p>
            <div className="space-y-2 pt-1">
              <div className="h-2.5 w-full overflow-hidden border border-[#243154] bg-[#06080f]">
                <div
                  className="h-full bg-[#73daca] transition-all duration-700"
                  style={{ width: pct }}
                />
              </div>
              <p className="font-dos flex items-center gap-2 text-[17px] tracking-[0.06em] text-[#73daca]">
                <span className="inline-block h-1.5 w-1.5 animate-pulse bg-[#73daca]" />
                <span>{CONFIRM_STEPS[confirmStage]}</span>
              </p>
            </div>
          </section>
        </div>
      </AppShell>
    );
  }

  if (loading) {
    return (
      <AppShell size="sm">
        <p className="font-dos p-10 text-center text-[20px] text-[#8c9bb8]">Loading invite…</p>
      </AppShell>
    );
  }

  if (notFound) {
    return (
      <AppShell size="sm">
        <div className="flex min-h-full flex-col justify-center py-2">
          <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
            <span className="pixel-chip pixel-chip-amber">Invite closed</span>
            <h1 className="phosphor font-dos mt-3 text-[28px] leading-tight text-[#e2eaf6]">
              This invite is no longer active
            </h1>
            <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
              It may have already confirmed, expired, or been passed on. Check Home for your
              confirmed chats.
            </p>
            <Link
              href="/home"
              className="pixel-btn mt-5 inline-flex items-center justify-center px-4"
            >
              Back to Home
            </Link>
          </section>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell size="sm">
      <div className="flex min-h-full flex-col justify-center py-2">
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <span className="pixel-chip pixel-chip-blue">Coffee invite</span>
          <h1 className="phosphor font-dos mt-3 text-[30px] leading-tight text-[#e2eaf6]">
            {slotLabel ?? "45-minute coffee chat"}
          </h1>
          <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
            Does this time work for a 45-minute coffee? Once everyone confirms, we&apos;ll text
            you the intro and spot.
          </p>

          {message && (
            <p className="mt-4 border border-[#73daca]/40 bg-[#73daca]/10 p-3 text-[12.5px] text-[#b4efe4]">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="font-dos mt-4 text-[17px] text-[#e08289]">
              {error}
            </p>
          )}

          {promptHours ? (
            <Link
              href="/availability"
              className="pixel-btn mt-5 inline-flex items-center justify-center px-4"
            >
              Update weekly windows
            </Link>
          ) : myDecision === "accepted" ? (
            <div className="mt-5 space-y-3">
              <p className="font-dos text-[19px] text-[#73daca]">
                You&apos;re in — waiting on the other side to confirm.
              </p>
              <p className="text-[12.5px] leading-relaxed text-[#8c9bb8]">
                We&apos;ll text everyone as soon as it&apos;s locked in.
              </p>
              <Link href="/home" className="pixel-btn-secondary w-full px-4">
                Back to Home
              </Link>
            </div>
          ) : myDecision === "passed" ? (
            <Link
              href="/home"
              className="pixel-btn-secondary mt-5 w-full px-4"
            >
              Back to Home
            </Link>
          ) : (
            <div className="mt-6 space-y-3">
              <button type="button" onClick={() => act("accept")} disabled={busy} className="pixel-btn px-4">
                Accept this time
              </button>
              <button
                type="button"
                onClick={() => act("other_time")}
                disabled={busy}
                className="pixel-btn-secondary w-full px-4"
              >
                {busyAction === "other_time" ? "Finding another time…" : "Other times"}
              </button>
              <button
                type="button"
                onClick={() => act("pass")}
                disabled={busy}
                className="pixel-link min-h-[44px] w-full hover:text-[#e08289]"
              >
                Pass on this match
              </button>
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
