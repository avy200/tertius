"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";

const VaporwaveBackdrop = dynamic(() => import("@/components/VaporwaveBackdrop"), {
  ssr: false,
});

interface MeData {
  person: { id: string; name: string; role: string; team: string; status: string };
  profile: { version: number; approvedAt: string | null } | null;
  availabilityRules: Array<{ weekday: number; startLocal: string; endLocal: string }>;
  activeProposal: {
    id: string;
    slotLabel: string;
    myDecision: string;
  } | null;
  matches: Array<{
    id: string;
    status: string;
    trioOrigin: string;
    slotLabel: string | null;
    cafe: { name: string; address: string } | null;
  }>;
}

export default function HomePage() {
  const router = useRouter();
  const [data, setData] = useState<MeData | null>(null);
  const [loading, setLoading] = useState(true);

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
        if (d) setData(d);
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading || !data) {
    return (
      <div className="font-dos-mono min-h-screen bg-[#06080f] text-[#8c9bb8]">
        <NavBar />
        <p className="font-dos p-10 text-center text-[20px] tracking-[0.08em]">
          Loading your salon…
        </p>
      </div>
    );
  }

  const needsProfile = !data.profile?.approvedAt;
  const needsHours = data.availabilityRules.length === 0;
  const isPaused = data.person.status === "paused";

  return (
    <div className="font-dos-mono relative min-h-screen">
      <VaporwaveBackdrop />
      <NavBar />

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:px-5 sm:py-8">
        <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`pixel-chip ${isPaused ? "pixel-chip-amber" : "pixel-chip-mint"}`}>
              {isPaused ? "Paused" : "In the room"}
            </span>
            {data.person.team && (
              <span className="font-dos text-[16px] uppercase tracking-[0.1em] text-[#8c9bb8]">
                {data.person.team}
              </span>
            )}
          </div>

          <h1 className="phosphor font-dos mt-3 text-[32px] leading-none text-[#e2eaf6] sm:text-[36px]">
            Hi, {data.person.name ? data.person.name.split(" ")[0] : "there"}
          </h1>

          <p className="mt-2.5 text-pretty text-[13px] leading-[1.55] text-[#8c9bb8]">
            {isPaused
              ? "Matching is paused. Resume anytime in Settings."
              : needsProfile
                ? "Start with a short chat so Tertius can draft your editable bio."
                : needsHours
                  ? "Connect your Google Calendar or pick a few weekly coffee windows in New York time."
                  : data.activeProposal
                    ? "Tertius found a match. Accept or pick another time—identities are revealed once everyone confirms."
                    : "Nothing to do right now. You’ll get one SMS when Tertius finds a strong match."}
          </p>

          {(needsProfile || needsHours) && (
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              {needsProfile && (
                <Link href="/interview" className="pixel-btn inline-flex items-center justify-center px-5 sm:w-auto">
                  Start chat
                </Link>
              )}
              {needsHours && (
                <Link href="/availability" className="pixel-btn-secondary px-5">
                  Set coffee windows
                </Link>
              )}
            </div>
          )}
        </section>

        {data.activeProposal && (
          <section className="pixel-card p-5 sm:p-6">
            <span className="pixel-chip pixel-chip-blue">Pending proposal</span>
            <h2 className="phosphor font-dos mt-2.5 text-[26px] leading-tight text-[#e2eaf6]">
              {data.activeProposal.slotLabel} · 45 min
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-[#8c9bb8]">
              Status:{" "}
              <span className="text-[#73daca]">{data.activeProposal.myDecision}</span> · Rank stays
              at the door until everyone confirms.
            </p>
            <Link
              href={`/proposal/${data.activeProposal.id}`}
              className="pixel-btn mt-4 inline-flex items-center justify-center px-5 sm:w-auto"
            >
              Respond to proposal
            </Link>
          </section>
        )}

        <section className="pixel-card p-5 sm:p-6">
          <h2 className="font-dos text-[20px] uppercase tracking-[0.12em] text-[#73daca]">
            Your coffee chats
          </h2>
          {data.matches.length === 0 ? (
            <p className="mt-2.5 text-[13px] text-[#5c6c8a]">No confirmed chats yet.</p>
          ) : (
            <ul className="mt-3.5 space-y-3">
              {data.matches.map((m) => (
                <li
                  key={m.id}
                  className="flex flex-col justify-between gap-3 border border-[#243154] bg-[#06080f]/80 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-dos text-[21px] leading-tight text-[#e2eaf6]">
                      {m.slotLabel ?? "Scheduled"} · {m.trioOrigin === "pair" ? "Pair" : "Trio"}
                    </p>
                    <p className="mt-1 text-[12px] text-[#8c9bb8]">
                      {m.cafe ? `${m.cafe.name} (${m.cafe.address})` : "Cafe not chosen yet"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link href={`/match/${m.id}`} className="pixel-btn-secondary px-4">
                      Intro
                    </Link>
                    <Link href={`/feedback/${m.id}`} className="pixel-btn-secondary px-4">
                      Feedback
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
