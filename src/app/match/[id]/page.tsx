"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { buildGoogleCalendarUrl, buildOutlookCalendarUrl } from "@/lib/calendar";
import { getMeetingPhase, type MatchStatus } from "@/lib/domain";

interface Cafe {
  id: string;
  name: string;
  address: string;
  crossStreet: string;
  mapsUrl: string;
}

interface MatchDetail {
  id: string;
  status: MatchStatus;
  trioOrigin: string;
  slotUtc: string | null;
  slotLabel: string | null;
  cafe: Cafe | null;
  introBody: string | null;
}

export default function MatchIntroPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [match, setMatch] = useState<MatchDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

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
        const found = (d.matches ?? []).find((m: MatchDetail) => m.id === id) ?? null;
        setMatch(found);
      })
      .finally(() => setLoading(false));
  }, [id, router]);

  async function cancelMatch() {
    setCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/matches/${id}/cancel`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not cancel chat");
      router.push("/home");
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : "Could not cancel chat");
      setCancelling(false);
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

  const locationStr = match.cafe
    ? `${match.cafe.name} — ${match.cafe.address}`
    : "Near Herald Square";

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
            <span className="pixel-chip pixel-chip-mint">Your intro</span>
            <span className="font-dos text-[17px] tracking-[0.06em] text-[#8c9bb8]">
              {match.slotLabel} · 45 min
            </span>
          </div>
          <div className="mt-4 whitespace-pre-wrap text-[14px] leading-[1.75] text-[#e2eaf6]">
            {match.introBody ?? "Your intro note is being prepared…"}
          </div>
        </article>

        {/* Assigned Meeting Point */}
        {match.cafe && (
          <section className="pixel-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-dos text-[20px] uppercase tracking-[0.1em] text-[#8c9bb8]">
                Meeting spot
              </h2>
              {match.cafe.mapsUrl && (
                <a
                  href={match.cafe.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-dos text-[16px] uppercase tracking-[0.08em] text-[#7aa2f7] hover:text-[#73daca] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#73daca]"
                >
                  Open in Maps ↗
                </a>
              )}
            </div>
            <p className="font-dos mt-2 text-[22px] leading-tight text-[#e2eaf6]">
              {match.cafe.name}
            </p>
            <p className="mt-1 text-[12.5px] text-[#8c9bb8]">
              {match.cafe.address}
              {match.cafe.crossStreet ? ` · ${match.cafe.crossStreet}` : ""}
            </p>
          </section>
        )}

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

        {/* Cancellation note & action (strictly before slotUtc per domain.ts getMeetingPhase) */}
        {getMeetingPhase(match.status, Date.now(), match.slotUtc ? Date.parse(match.slotUtc) : 0) ===
          "upcoming" && (
          <section className="pixel-card p-5">
            <p className="text-[12.5px] leading-relaxed text-[#8c9bb8]">
              Need to cancel? Please let us know at least 24 hours in advance so we can find a new
              match for the slot.
            </p>
            {cancelError && (
              <p role="alert" className="font-dos mt-2 text-[17px] text-[#e08289]">
                {cancelError}
              </p>
            )}
            {confirmingCancel ? (
              <div className="mt-3 flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={cancelMatch}
                  disabled={cancelling}
                  className="pixel-btn-danger px-4"
                >
                  {cancelling ? "Cancelling…" : "Yes, cancel this chat"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingCancel(false)}
                  disabled={cancelling}
                  className="pixel-link min-h-[44px] px-3"
                >
                  Keep it
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingCancel(true)}
                className="pixel-link mt-2 inline-flex min-h-[44px] items-center text-[#8c9bb8] hover:text-[#e08289]"
              >
                Cancel this chat
              </button>
            )}
          </section>
        )}

        {getMeetingPhase(match.status, Date.now(), match.slotUtc ? Date.parse(match.slotUtc) : 0) ===
          "completed" && (
          <div className="flex justify-end">
            <Link href={`/feedback/${match.id}`} className="pixel-link inline-flex min-h-[44px] items-center">
              After your chat: share quick feedback →
            </Link>
          </div>
        )}
      </div>
    </AppShell>
  );
}
