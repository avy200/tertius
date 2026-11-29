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
      <div className="min-h-screen bg-[#0c0618] text-slate-300">
        <NavBar />
        <p className="p-8 text-center text-sm">Entering the salon...</p>
      </div>
    );
  }

  const needsProfile = !data.profile?.approvedAt;
  const needsHours = data.availabilityRules.length === 0;

  return (
    <div className="relative min-h-screen">
      <VaporwaveBackdrop />
      <NavBar />

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-8">
        <section className="vapor-card rounded-2xl p-6">
          <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">
            {data.person.status === "paused" ? "Paused" : "In the Room"} · {data.person.team}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white">Hi, {data.person.name.split(" ")[0]}</h1>
          <p className="mt-2 text-sm text-slate-300">
            {data.person.status === "paused"
              ? "Your matching is paused. Resume anytime in Settings."
              : needsProfile
                ? "Start with a short conversation so Tertius can draft your profile."
                : needsHours
                  ? "Add a few weekly coffee windows in New York time so Tertius can match you."
                  : data.activeProposal
                    ? "Tertius found you a match. Accept or pick another time—identities are revealed once everyone confirms."
                    : "Nothing to do right now. You'll get one SMS when Tertius finds a genuinely strong match."}
          </p>

          {(needsProfile || needsHours) && (
            <div className="mt-4 flex flex-wrap gap-3">
              {needsProfile && (
                <Link
                  href="/interview"
                  className="rounded-lg bg-fuchsia-600 px-4 py-2 text-sm font-semibold text-white hover:bg-fuchsia-500"
                >
                  Start Interview
                </Link>
              )}
              {needsHours && (
                <Link
                  href="/availability"
                  className="rounded-lg border border-cyan-400/50 px-4 py-2 text-sm font-semibold text-cyan-300 hover:bg-cyan-400/10"
                >
                  Set Coffee Windows
                </Link>
              )}
            </div>
          )}
        </section>

        {data.activeProposal && (
          <section className="vapor-card rounded-2xl border-cyan-400/40 p-6">
            <p className="text-xs font-semibold uppercase tracking-widest text-fuchsia-300">
              Pending Proposal
            </p>
            <h2 className="mt-1 text-lg font-semibold text-white">
              {data.activeProposal.slotLabel} · 45 min
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Your status: <span className="text-cyan-300">{data.activeProposal.myDecision}</span> · Rank stays at the door until everyone confirms.
            </p>
            <Link
              href={`/proposal/${data.activeProposal.id}`}
              className="mt-4 inline-block rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white"
            >
              Respond to Proposal
            </Link>
          </section>
        )}

        <section className="vapor-card rounded-2xl p-6">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-cyan-300">
            Your Coffee Chats
          </h2>
          {data.matches.length === 0 ? (
            <p className="mt-3 text-sm text-slate-400">No confirmed chats yet.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {data.matches.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-black/40 p-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {m.slotLabel ?? "Scheduled"} · {m.trioOrigin === "pair" ? "Pair" : "Trio"}
                    </p>
                    <p className="text-xs text-slate-400">
                      {m.cafe ? `${m.cafe.name} (${m.cafe.address})` : "Cafe not chosen yet"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Link
                      href={`/match/${m.id}`}
                      className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                    >
                      Intro
                    </Link>
                    <Link
                      href={`/feedback/${m.id}`}
                      className="rounded-md border border-fuchsia-400/40 px-3 py-1.5 text-xs font-medium text-fuchsia-300 hover:bg-fuchsia-500/10"
                    >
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
