"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { NavBar } from "@/components/NavBar";

export default function ProposalPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [slotLabel, setSlotLabel] = useState<string | null>(null);
  const [myDecision, setMyDecision] = useState<string>("pending");
  const [message, setMessage] = useState<string | null>(null);
  const [promptHours, setPromptHours] = useState(false);
  const [busy, setBusy] = useState(false);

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
        if (d?.activeProposal && d.activeProposal.id === id) {
          setSlotLabel(d.activeProposal.slotLabel);
          setMyDecision(d.activeProposal.myDecision);
        }
      });
  }, [id, router]);

  async function act(action: "accept" | "other_time" | "pass") {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/proposals/${id}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Error");

      if (data.confirmed) {
        router.push(`/match/${data.matchId}`);
        return;
      }
      if (data.promptUpdateWindows) {
        setPromptHours(true);
        setMessage("Those times didn't work—update your weekly windows and Tertius will find a fresh slot.");
      } else if (data.nextSlotLabel) {
        setSlotLabel(data.nextSlotLabel);
        setMyDecision("pending");
        setMessage(`New slot offered: ${data.nextSlotLabel}.`);
      } else if (action === "accept") {
        setMyDecision("accepted");
        setMessage("Accepted! As soon as everyone confirms, you'll get your personal intro note.");
      } else if (action === "pass") {
        setMessage("Passed—no reason needed. You're back in the room whenever the next strong match forms.");
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-md px-4 py-10">
        <div className="rounded-2xl border border-white/15 bg-slate-900/80 p-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
            Coffee Match Proposal
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white">
            {slotLabel ?? "45-minute coffee chat"}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">
            Rank stays at the door: you&apos;re accepting a time, not a title. Who you&apos;re meeting is revealed in your personal intro note once everyone confirms.
          </p>

          {message && (
            <p className="mt-4 rounded-lg bg-cyan-950/60 p-3 text-xs text-cyan-200">{message}</p>
          )}

          {promptHours ? (
            <Link
              href="/availability"
              className="mt-5 block w-full rounded-lg bg-cyan-600 py-3 text-center text-sm font-semibold text-white"
            >
              Update Weekly Windows
            </Link>
          ) : myDecision === "accepted" ? (
            <p className="mt-6 text-sm text-emerald-400">
              You accepted this time. Waiting on the rest of your group.
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              <button
                onClick={() => act("accept")}
                disabled={busy}
                className="w-full rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 py-3 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
              >
                Accept This Time
              </button>
              <button
                onClick={() => act("other_time")}
                disabled={busy}
                className="w-full rounded-lg border border-white/20 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/5 disabled:opacity-50"
              >
                Other Times
              </button>
              <button
                onClick={() => act("pass")}
                disabled={busy}
                className="w-full py-2 text-xs text-slate-400 hover:text-rose-300 disabled:opacity-50"
              >
                Pass on this match
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
