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
          "Accepted. As soon as everyone confirms, you'll receive your personal intro note."
        );
      } else if (action === "pass") {
        setMessage(
          "Passed—no reason needed. You're back in the room whenever the next strong match forms."
        );
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="font-dos-mono min-h-screen bg-[#06080f]">
      <NavBar />
      <main className="mx-auto max-w-[420px] px-4 py-8 sm:px-5">
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <span className="pixel-chip pixel-chip-blue">Coffee match proposal</span>
          <h1 className="phosphor font-dos mt-3 text-[30px] leading-tight text-[#e2eaf6]">
            {slotLabel ?? "45-minute coffee chat"}
          </h1>
          <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
            Rank stays at the door: you&apos;re accepting a time, not a title. Who you&apos;re
            meeting is revealed in your personal intro note once everyone confirms.
          </p>

          {message && (
            <p className="mt-4 border border-[#73daca]/40 bg-[#73daca]/10 p-3 text-[12.5px] text-[#b4efe4]">
              {message}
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
            <p className="font-dos mt-5 text-[19px] text-[#73daca]">
              You accepted this time. Waiting on the rest of your group.
            </p>
          ) : (
            <div className="mt-6 space-y-3">
              <button onClick={() => act("accept")} disabled={busy} className="pixel-btn px-4">
                Accept this time
              </button>
              <button
                onClick={() => act("other_time")}
                disabled={busy}
                className="pixel-btn-secondary w-full px-4"
              >
                Other times
              </button>
              <button
                onClick={() => act("pass")}
                disabled={busy}
                className="pixel-link min-h-[44px] w-full hover:text-[#e08289]"
              >
                Pass on this match
              </button>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
