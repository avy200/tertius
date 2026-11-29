"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { NavBar } from "@/components/NavBar";
import { buildGoogleCalendarUrl, buildOutlookCalendarUrl } from "@/lib/calendar";

interface Cafe {
  id: string;
  name: string;
  address: string;
  crossStreet: string;
  mapsUrl: string;
}

interface MatchDetail {
  id: string;
  status: string;
  trioOrigin: string;
  slotUtc: string | null;
  slotLabel: string | null;
  cafe: Cafe | null;
  menuOrder: string[];
  introBody: string | null;
}

export default function MatchIntroPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [picking, setPicking] = useState(false);
  const [cafeMsg, setCafeMsg] = useState<string | null>(null);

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
        setCafes(d.cafes ?? []);
        const found = (d.matches ?? []).find((m: MatchDetail) => m.id === id) ?? null;
        setMatch(found);
      });
  }, [id, router]);

  async function selectCafe(cafeId: string) {
    setPicking(true);
    setCafeMsg(null);
    try {
      const res = await fetch(`/api/matches/${id}/cafe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cafeId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setMatch((prev) => (prev ? { ...prev, cafe: data.cafe } : prev));
      setCafeMsg(`Meeting point updated to ${data.cafe.name}.`);
    } catch (err) {
      setCafeMsg(err instanceof Error ? err.message : "Could not update cafe");
    } finally {
      setPicking(false);
    }
  }

  if (!match) {
    return (
      <div className="min-h-screen bg-[#0c0618]">
        <NavBar />
        <p className="p-8 text-center text-sm text-slate-400">Loading your introduction...</p>
      </div>
    );
  }

  // Order cafes in this group's shuffled menu order
  const orderedCafes =
    match.menuOrder.length > 0
      ? match.menuOrder.map((cid) => cafes.find((c) => c.id === cid)).filter((c): c is Cafe => Boolean(c))
      : cafes;

  const locationStr = match.cafe
    ? `${match.cafe.name} — ${match.cafe.address}`
    : "Near Herald Square (choose cafe in Tertius)";

  const calEvent = match.slotUtc
    ? {
        matchId: match.id,
        icsUid: `${match.id}@tertius.local`,
        icsSequence: 1,
        startUtc: new Date(match.slotUtc),
        title: "Tertius Coffee Chat",
        description: "45-minute coffee chat arranged by Tertius.",
        location: locationStr,
      }
    : null;

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-2xl space-y-6 px-4 py-6">
        {/* Intro Note — highest legibility, restrained styling */}
        <article className="rounded-2xl border border-white/15 bg-slate-950 p-6 shadow-xl">
          <div className="flex items-center justify-between text-xs text-cyan-300">
            <span className="uppercase tracking-widest">Your Consigliere Note</span>
            <span>{match.slotLabel} · 45 min</span>
          </div>
          <div className="mt-4 whitespace-pre-wrap text-[15px] leading-7 text-slate-100">
            {match.introBody ?? "Your intro note is being prepared..."}
          </div>
        </article>

        {/* Calendar Links */}
        {calEvent && (
          <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-300">
              Add to Calendar
            </h2>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <a
                href={buildGoogleCalendarUrl(calEvent)}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Google Calendar
              </a>
              <a
                href={buildOutlookCalendarUrl(calEvent)}
                target="_blank"
                rel="noreferrer"
                className="rounded-lg bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                Outlook
              </a>
              <a
                href={`/api/ics/${match.id}`}
                className="rounded-lg border border-cyan-400/50 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                Apple / .ics
              </a>
            </div>
          </section>
        )}

        {/* Herald Square Cafe Picker */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/70 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-300">
              Meeting Point (Herald Square)
            </h2>
            {match.cafe && (
              <span className="text-xs font-medium text-emerald-400">
                Current: {match.cafe.name}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Anyone in the group can pick or change the cafe up to 1 hour before coffee.
          </p>
          {cafeMsg && <p className="mt-2 text-xs text-cyan-300">{cafeMsg}</p>}
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {orderedCafes.map((cafe) => {
              const active = match.cafe?.id === cafe.id;
              return (
                <button
                  key={cafe.id}
                  disabled={picking}
                  onClick={() => selectCafe(cafe.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    active
                      ? "border-cyan-400 bg-cyan-500/15"
                      : "border-white/10 bg-black/40 hover:border-white/25"
                  }`}
                >
                  <p className="text-sm font-semibold text-white">{cafe.name}</p>
                  <p className="text-[11px] text-slate-400">{cafe.address}</p>
                  <p className="text-[11px] text-slate-500">{cafe.crossStreet}</p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end">
          <Link
            href={`/feedback/${match.id}`}
            className="text-xs text-fuchsia-300 hover:underline"
          >
            After your chat: share quick feedback →
          </Link>
        </div>
      </main>
    </div>
  );
}
