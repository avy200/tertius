"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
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
  const [loading, setLoading] = useState(true);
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
      })
      .finally(() => setLoading(false));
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

  if (loading) {
    return (
      <AppShell>
        <p className="font-dos p-10 text-center text-[20px] text-[#8c9bb8]">
          Loading your introduction…
        </p>
      </AppShell>
    );
  }

  if (!match) {
    return (
      <AppShell size="sm">
        <div className="flex min-h-full flex-col justify-center py-2">
          <section className="pixel-panel px-5 pb-5 pt-6 sm:px-6">
            <h1 className="phosphor font-dos text-[28px] leading-tight text-[#e2eaf6]">
              Coffee chat not found
            </h1>
            <p className="mt-2 text-[12.5px] leading-relaxed text-[#8c9bb8]">
              This match isn&apos;t in your active list. Head back to Home to see your chats.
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

  const orderedCafes =
    match.menuOrder.length > 0
      ? match.menuOrder
          .map((cid) => cafes.find((c) => c.id === cid))
          .filter((c): c is Cafe => Boolean(c))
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
    <AppShell>
      <div className="space-y-4 pb-2">
        {/* Intro Note — highest legibility, restrained styling */}
        <article className="pixel-panel px-5 pb-6 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243154] pb-3">
            <span className="pixel-chip pixel-chip-mint">Your intro note</span>
            <span className="font-dos text-[17px] tracking-[0.06em] text-[#8c9bb8]">
              {match.slotLabel} · 45 min
            </span>
          </div>
          <div className="mt-4 whitespace-pre-wrap text-[14px] leading-[1.75] text-[#e2eaf6]">
            {match.introBody ?? "Your intro note is being prepared…"}
          </div>
        </article>

        {/* Calendar Links */}
        {calEvent && (
          <section className="pixel-card p-5">
            <h2 className="font-dos text-[20px] uppercase tracking-[0.1em] text-[#8c9bb8]">
              Add to calendar
            </h2>
            <div className="mt-3 flex flex-wrap gap-2.5">
              <a
                href={buildGoogleCalendarUrl(calEvent)}
                target="_blank"
                rel="noreferrer"
                className="pixel-btn-secondary px-4"
              >
                Google Calendar
              </a>
              <a
                href={buildOutlookCalendarUrl(calEvent)}
                target="_blank"
                rel="noreferrer"
                className="pixel-btn-secondary px-4"
              >
                Outlook
              </a>
              <a href={`/api/ics/${match.id}`} className="pixel-btn-secondary px-4 text-[#73daca]">
                Apple / .ics
              </a>
            </div>
          </section>
        )}

        {/* Herald Square Cafe Picker */}
        <section className="pixel-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-dos text-[20px] uppercase tracking-[0.1em] text-[#e2eaf6]">
              Meeting point (Herald Square)
            </h2>
            {match.cafe && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="pixel-chip pixel-chip-mint">Current: {match.cafe.name}</span>
                {match.cafe.mapsUrl && (
                  <a
                    href={match.cafe.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-dos text-[16px] uppercase tracking-[0.08em] text-[#7aa2f7] hover:text-[#73daca]"
                  >
                    Open in Maps ↗
                  </a>
                )}
              </div>
            )}
          </div>
          <p className="mt-1.5 text-[12.5px] text-[#8c9bb8]">
            Anyone in the group can pick or change the cafe up to 1 hour before coffee.
          </p>
          {cafeMsg && <p className="font-dos mt-2 text-[18px] text-[#73daca]">{cafeMsg}</p>}
          <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {orderedCafes.map((cafe) => {
              const active = match.cafe?.id === cafe.id;
              return (
                <button
                  key={cafe.id}
                  disabled={picking}
                  onClick={() => selectCafe(cafe.id)}
                  className={`border p-3.5 text-left transition ${
                    active
                      ? "border-[#73daca] bg-[#73daca]/12"
                      : "border-[#243154] bg-[#06080f]/80 hover:border-[#7aa2f7]/60"
                  }`}
                >
                  <p className="font-dos text-[20px] leading-tight text-[#e2eaf6]">{cafe.name}</p>
                  <p className="mt-1 text-[11.5px] text-[#8c9bb8]">{cafe.address}</p>
                  <p className="text-[11px] text-[#5c6c8a]">{cafe.crossStreet}</p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="flex justify-end">
          <Link href={`/feedback/${match.id}`} className="pixel-link inline-flex min-h-[44px] items-center">
            After your chat: share quick feedback →
          </Link>
        </div>
      </div>
    </AppShell>
  );
}
