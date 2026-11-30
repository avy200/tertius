"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";
import { OnboardingSteps } from "@/components/OnboardingSteps";

const DAYS = [
  { weekday: 1, label: "Mon" },
  { weekday: 2, label: "Tue" },
  { weekday: 3, label: "Wed" },
  { weekday: 4, label: "Thu" },
  { weekday: 5, label: "Fri" },
];

const WINDOWS = [
  { id: "am", label: "9:30–11:30", startLocal: "09:30", endLocal: "11:30" },
  { id: "mid", label: "11:30–2:00", startLocal: "11:30", endLocal: "14:00" },
  { id: "pm", label: "2:00–4:30", startLocal: "14:00", endLocal: "16:30" },
];

interface CalendarStatus {
  configured: boolean;
  connected: boolean;
  googleEmail: string | null;
  syncStatus: "connected" | "revoked" | "error" | null;
  lastSyncedAt: string | null;
}

export default function AvailabilityPage() {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [calendar, setCalendar] = useState<CalendarStatus | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const calParam = params.get("calendar");
    if (calParam === "connected") {
      setBanner(
        "Google Calendar connected. Tertius reads busy timestamps only and never edits your calendar."
      );
    } else if (calParam === "denied") {
      setBanner(
        "Google Calendar connection was cancelled. You can connect anytime or set preferred hours below."
      );
    } else if (calParam === "error" || calParam === "invalid_state") {
      setBanner("Could not complete Google Calendar connection. Please try again.");
    }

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
        if (d.calendar) setCalendar(d.calendar);
        if (!d.availabilityRules) return;
        const next = new Set<string>();
        for (const rule of d.availabilityRules) {
          for (const w of WINDOWS) {
            if (rule.startLocal <= w.startLocal && rule.endLocal >= w.endLocal) {
              next.add(`${rule.weekday}:${w.id}`);
            } else if (rule.startLocal < w.endLocal && rule.endLocal > w.startLocal) {
              next.add(`${rule.weekday}:${w.id}`);
            }
          }
        }
        setSelected(next);
      });
  }, [router]);

  function toggleCell(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setSaved(false);
  }

  async function disconnectCalendar() {
    setDisconnecting(true);
    await fetch("/api/calendar/google/disconnect", { method: "POST" });
    setCalendar((prev) =>
      prev
        ? { ...prev, connected: false, googleEmail: null, syncStatus: null, lastSyncedAt: null }
        : prev
    );
    setBanner("Google Calendar disconnected.");
    setDisconnecting(false);
  }

  async function save() {
    setSaving(true);
    const rules: Array<{ weekday: number; startLocal: string; endLocal: string }> = [];
    for (const key of selected) {
      const [dayStr, winId] = key.split(":");
      const w = WINDOWS.find((x) => x.id === winId);
      if (w) {
        rules.push({ weekday: Number(dayStr), startLocal: w.startLocal, endLocal: w.endLocal });
      }
    }
    await fetch("/api/availability", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rules }),
    });
    setSaving(false);
    setSaved(true);
  }

  return (
    <div className="font-dos-mono min-h-screen bg-[#06080f]">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-6 sm:px-5">
        <OnboardingSteps current={3} />
        <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
          Calendar &amp; coffee hours
        </h1>
        <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
          Connect Google Calendar so Tertius finds real 45-minute openings up to 4 weeks out—with a
          15-minute walk buffer before and after every meeting (New York time).
        </p>

        {banner && (
          <div className="mt-4 border border-[#73daca]/40 bg-[#73daca]/10 px-4 py-3 text-[12.5px] text-[#b4efe4]">
            {banner}
          </div>
        )}

        {/* Google Calendar OAuth Card */}
        <section className="pixel-panel mt-5 px-5 pb-5 pt-6 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-dos text-[22px] uppercase tracking-[0.08em] text-[#e2eaf6]">
                Google Calendar
              </h2>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#8c9bb8]">
                Reads <span className="text-[#e2eaf6]">busy timestamps only</span> (never titles,
                attendees, or edits). Confirmed chats include one-click Add-to-Calendar and{" "}
                <code>.ics</code> links.
              </p>
            </div>
            {calendar?.connected ? (
              <button
                type="button"
                onClick={disconnectCalendar}
                disabled={disconnecting}
                className="pixel-btn-secondary shrink-0 px-4"
              >
                {disconnecting ? "Disconnecting…" : "Disconnect"}
              </button>
            ) : calendar?.configured === false ? (
              <span className="pixel-chip pixel-chip-amber shrink-0">OAuth not configured</span>
            ) : (
              <a
                href="/api/calendar/google/connect"
                className="pixel-btn inline-flex shrink-0 items-center justify-center px-5 sm:w-auto"
              >
                Connect Google Calendar
              </a>
            )}
          </div>

          {calendar?.connected && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#243154] pt-3 text-[12px] text-[#8c9bb8]">
              <span className="pixel-chip pixel-chip-mint">
                Connected{calendar.googleEmail ? ` · ${calendar.googleEmail}` : ""}
              </span>
              {calendar.lastSyncedAt && (
                <span className="text-[#5c6c8a]">
                  Last synced {new Date(calendar.lastSyncedAt).toLocaleString()}
                </span>
              )}
            </div>
          )}

          {calendar?.syncStatus === "revoked" && (
            <p className="mt-3 text-[12.5px] text-[#e0b878]">
              Google Calendar access was revoked. Reconnect above so Tertius can read free/busy
              windows.
            </p>
          )}
        </section>

        {/* Optional Preferred Coffee Hours */}
        <section className="mt-6">
          <h2 className="font-dos text-[22px] uppercase tracking-[0.08em] text-[#e2eaf6]">
            Preferred coffee hours (optional)
          </h2>
          <p className="mt-1 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
            {calendar?.connected
              ? "Leave empty to use default weekday hours (Mon–Fri 9:30–4:30) minus your calendar, or pick specific windows you prefer."
              : "Without a connected calendar, Tertius only proposes 45-minute times inside the windows you select below."}
          </p>

          <div className="pixel-card mt-3 overflow-x-auto p-4">
            <table className="w-full text-left">
              <thead>
                <tr className="font-dos text-[16px] uppercase tracking-[0.1em] text-[#8c9bb8]">
                  <th className="pb-3 pr-2 font-normal">Window</th>
                  {DAYS.map((d) => (
                    <th key={d.weekday} className="pb-3 text-center font-normal">
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#243154]/60">
                {WINDOWS.map((w) => (
                  <tr key={w.id}>
                    <td className="font-dos py-2.5 pr-2 text-[17px] whitespace-nowrap text-[#e2eaf6]">
                      {w.label}
                    </td>
                    {DAYS.map((d) => {
                      const key = `${d.weekday}:${w.id}`;
                      const on = selected.has(key);
                      return (
                        <td key={key} className="py-2 text-center">
                          <button
                            type="button"
                            onClick={() => toggleCell(key)}
                            className={`font-dos inline-flex h-11 w-12 items-center justify-center border text-[16px] uppercase tracking-[0.06em] transition ${
                              on
                                ? "border-[#7aa2f7] bg-[#7aa2f7]/22 text-[#cfe0ff]"
                                : "border-[#243154] bg-[#06080f]/80 text-[#5c6c8a] hover:border-[#7aa2f7]/50 hover:text-[#8c9bb8]"
                            }`}
                          >
                            {on ? "Open" : "—"}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="pixel-btn px-5 sm:w-auto"
            >
              {saving ? "Saving…" : "Save preferences"}
            </button>
            {saved && <span className="font-dos text-[19px] text-[#73daca]">Saved.</span>}
          </div>
        </section>
      </main>
    </div>
  );
}
