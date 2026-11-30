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
  { id: "am", label: "9:30–11:30 AM", startLocal: "09:30", endLocal: "11:30" },
  { id: "mid", label: "11:30 AM–2:00 PM", startLocal: "11:30", endLocal: "14:00" },
  { id: "pm", label: "2:00–4:30 PM", startLocal: "14:00", endLocal: "16:30" },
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
      setBanner("Google Calendar connected. Tertius reads busy timestamps only and never edits your calendar.");
    } else if (calParam === "denied") {
      setBanner("Google Calendar connection was cancelled. You can connect anytime or set preferred hours below.");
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
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-2xl px-4 py-6">
        <OnboardingSteps current={3} />
        <h1 className="text-xl font-semibold text-white">Calendar & Coffee Windows (New York)</h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          Connect your Google Calendar so Tertius can find real 45-minute openings up to 4 weeks out—with a 15-minute walk buffer before and after every meeting.
        </p>

        {banner && (
          <div className="mt-4 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-4 py-3 text-xs text-cyan-200">
            {banner}
          </div>
        )}

        {/* Google Calendar OAuth Card */}
        <section className="mt-5 rounded-xl border border-white/10 bg-slate-900/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Google Calendar</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Reads <span className="text-slate-200">busy timestamps only</span> (never event titles, attendees, or edits to your calendar). Confirmed matches include one-click Add-to-Calendar and `.ics` links.
              </p>
            </div>
            {calendar?.connected ? (
              <button
                type="button"
                onClick={disconnectCalendar}
                disabled={disconnecting}
                className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50"
              >
                {disconnecting ? "Disconnecting…" : "Disconnect"}
              </button>
            ) : calendar?.configured === false ? (
              <span className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200">
                Google OAuth not configured yet
              </span>
            ) : (
              <a
                href="/api/calendar/google/connect"
                className="rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                Connect Google Calendar
              </a>
            )}
          </div>

          {calendar?.connected && (
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/5 pt-3 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Connected{calendar.googleEmail ? ` (${calendar.googleEmail})` : ""}
              </span>
              {calendar.lastSyncedAt && (
                <span className="text-slate-500">
                  Last synced {new Date(calendar.lastSyncedAt).toLocaleString()}
                </span>
              )}
            </div>
          )}

          {calendar?.syncStatus === "revoked" && (
            <p className="mt-3 text-xs text-amber-300">
              Your Google Calendar access was revoked. Reconnect above so Tertius can read your free/busy windows.
            </p>
          )}
        </section>

        {/* Optional Preferred Coffee Hours */}
        <section className="mt-6">
          <h2 className="text-sm font-semibold text-white">Preferred Coffee Hours (Optional)</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            {calendar?.connected
              ? "Leave empty to use default weekday hours (Mon–Fri 9:30 AM – 4:30 PM) minus your calendar, or select specific windows you prefer for coffee chats."
              : "Without a connected calendar, Tertius only proposes 45-minute times inside the windows you select below."}
          </p>

          <div className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/70 p-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400">
                  <th className="pb-3 pr-2">Window</th>
                  {DAYS.map((d) => (
                    <th key={d.weekday} className="pb-3 text-center">
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {WINDOWS.map((w) => (
                  <tr key={w.id}>
                    <td className="py-3 pr-2 font-medium text-slate-200">{w.label}</td>
                    {DAYS.map((d) => {
                      const key = `${d.weekday}:${w.id}`;
                      const on = selected.has(key);
                      return (
                        <td key={key} className="py-2 text-center">
                          <button
                            type="button"
                            onClick={() => toggleCell(key)}
                            className={`h-10 w-12 rounded-lg text-xs font-semibold transition ${
                              on
                                ? "border border-cyan-400 bg-cyan-500/30 text-cyan-200"
                                : "border border-white/10 bg-black/40 text-slate-500 hover:border-white/25"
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

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save preferences"}
            </button>
            {saved && <span className="text-xs text-emerald-300">Saved!</span>}
          </div>
        </section>
      </main>
    </div>
  );
}
