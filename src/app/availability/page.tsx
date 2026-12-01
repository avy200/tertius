"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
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
  const [mode, setMode] = useState<"google" | "manual">("google");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [calendar, setCalendar] = useState<CalendarStatus | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [disconnecting, setDisconnecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const calParam = params.get("calendar");
    if (calParam === "connected") {
      setToast({
        kind: "ok",
        text: "Google Calendar connected — busy timestamps only, never titles or edits.",
      });
    } else if (calParam === "denied") {
      setToast({
        kind: "error",
        text: "Google Calendar connection cancelled. You can pick weekly hours instead.",
      });
    } else if (calParam === "error" || calParam === "invalid_state") {
      setToast({
        kind: "error",
        text: "Could not complete Google Calendar connection. Please try again.",
      });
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
        const rules = d.availabilityRules ?? [];
        const next = new Set<string>();
        for (const rule of rules) {
          for (const w of WINDOWS) {
            if (rule.startLocal <= w.startLocal && rule.endLocal >= w.endLocal) {
              next.add(`${rule.weekday}:${w.id}`);
            } else if (rule.startLocal < w.endLocal && rule.endLocal > w.startLocal) {
              next.add(`${rule.weekday}:${w.id}`);
            }
          }
        }
        setSelected(next);
        // Default to manual tab if user already saved manual hours without Google Calendar
        if (!d.calendar?.connected && next.size > 0) {
          setMode("manual");
        }
      });
  }, [router]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  function toggleCell(key: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    setSaved(false);
  }

  function selectAllWindows() {
    const all = new Set<string>();
    for (const d of DAYS) {
      for (const w of WINDOWS) all.add(`${d.weekday}:${w.id}`);
    }
    setSelected(all);
    setSaved(false);
  }

  function selectMiddayWindows() {
    const mid = new Set<string>();
    for (const d of DAYS) mid.add(`${d.weekday}:mid`);
    setSelected(mid);
    setSaved(false);
  }

  function clearAllWindows() {
    setSelected(new Set());
    setSaved(false);
  }

  async function disconnectCalendar() {
    setDisconnecting(true);
    try {
      await fetch("/api/calendar/google/disconnect", { method: "POST" });
      setCalendar((prev) =>
        prev
          ? { ...prev, connected: false, googleEmail: null, syncStatus: null, lastSyncedAt: null }
          : prev
      );
      setToast({ kind: "ok", text: "Google Calendar disconnected." });
    } finally {
      setDisconnecting(false);
    }
  }

  async function saveManualHours() {
    setSaving(true);
    setToast(null);
    try {
      const rules: Array<{ weekday: number; startLocal: string; endLocal: string }> = [];
      for (const key of selected) {
        const [dayStr, winId] = key.split(":");
        const w = WINDOWS.find((x) => x.id === winId);
        if (w) {
          rules.push({ weekday: Number(dayStr), startLocal: w.startLocal, endLocal: w.endLocal });
        }
      }
      const res = await fetch("/api/availability", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rules }),
      });
      if (!res.ok) throw new Error("Could not save coffee hours. Try again.");
      setSaved(true);
      setToast({ kind: "ok", text: "Coffee hours saved for the next 4 weeks." });
    } catch (err) {
      setToast({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not save coffee hours.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell
      top={
        <div>
          <OnboardingSteps current={3} />
          <h1 className="phosphor font-dos text-[28px] leading-none text-[#e2eaf6]">
            Your coffee hours
          </h1>
          <p className="mt-1 text-pretty text-[12px] leading-relaxed text-[#8c9bb8]">
            45-minute openings over the next 4 weeks, with a 15-minute walk buffer (New York time).
          </p>

          {/* Clean 2-option mode switcher */}
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("google")}
              aria-pressed={mode === "google"}
              className={`font-dos min-h-[42px] border px-3 text-[16px] uppercase tracking-[0.08em] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca] ${
                mode === "google"
                  ? "border-[#7aa2f7] bg-[#7aa2f7]/16 text-[#e2eaf6]"
                  : "border-[#243154] bg-[#06080f]/70 text-[#8c9bb8] hover:border-[#7aa2f7]/50 hover:text-[#e2eaf6]"
              }`}
            >
              Google Calendar
            </button>
            <button
              type="button"
              onClick={() => setMode("manual")}
              aria-pressed={mode === "manual"}
              className={`font-dos min-h-[42px] border px-3 text-[16px] uppercase tracking-[0.08em] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca] ${
                mode === "manual"
                  ? "border-[#7aa2f7] bg-[#7aa2f7]/16 text-[#e2eaf6]"
                  : "border-[#243154] bg-[#06080f]/70 text-[#8c9bb8] hover:border-[#7aa2f7]/50 hover:text-[#e2eaf6]"
              }`}
            >
              Pick hours manually
            </button>
          </div>
        </div>
      }
      footer={
        mode === "google" && !calendar?.connected && !toast ? undefined : (
          <div className="relative">
            {toast && (
              <button
                type="button"
                role="alert"
                onClick={() => setToast(null)}
                className={`absolute bottom-full left-0 right-0 mb-3 flex items-center justify-between gap-2 border px-3.5 py-2 text-left text-[12px] shadow-lg backdrop-blur-md ${
                  toast.kind === "error"
                    ? "border-[#e08289]/55 bg-[#160b0f]/95 text-[#f2b8bd]"
                    : "border-[#73daca]/50 bg-[#081416]/95 text-[#b4efe4]"
                }`}
              >
                <span>{toast.text}</span>
                <span className="font-dos text-[14px] uppercase opacity-70">×</span>
              </button>
            )}

            {mode === "google" ? (
              calendar?.connected ? (
                <Link href="/home" className="pixel-btn inline-flex items-center justify-center px-4">
                  Done — go to Home
                </Link>
              ) : null
            ) : (
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={saveManualHours}
                  disabled={saving}
                  className="pixel-btn flex-1 px-4"
                >
                  {saving ? "Saving…" : saved ? "Saved" : "Save coffee hours"}
                </button>
                {saved && (
                  <Link href="/home" className="pixel-btn-secondary shrink-0 px-4 text-[#73daca]">
                    Home →
                  </Link>
                )}
              </div>
            )}
          </div>
        )
      }
    >
      {mode === "google" ? (
        <section className="pixel-panel space-y-4 px-5 pb-5 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-dos text-[22px] uppercase tracking-[0.08em] text-[#e2eaf6]">
              Read-only availability
            </h2>
            <span className={`pixel-chip ${calendar?.connected ? "pixel-chip-mint" : "pixel-chip-blue"}`}>
              {calendar?.connected ? "Connected" : "Recommended"}
            </span>
          </div>

          <p className="text-pretty text-[12.5px] leading-[1.6] text-[#8c9bb8]">
            Tertius reads <span className="text-[#e2eaf6]">busy timestamps only</span>—never event
            titles, attendees, or descriptions, and never edits your calendar. Confirmed coffees
            include one-click Add-to-Calendar and <code>.ics</code> links.
          </p>

          {calendar?.connected ? (
            <div className="space-y-3 border-t border-[#243154] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12.5px] text-[#73daca]">
                  {calendar.googleEmail ?? "Google Calendar active"}
                </span>
                <button
                  type="button"
                  onClick={disconnectCalendar}
                  disabled={disconnecting}
                  className="pixel-chip transition hover:border-[#e08289] hover:text-[#f2b8bd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
                >
                  {disconnecting ? "Disconnecting…" : "Disconnect"}
                </button>
              </div>
              {calendar.lastSyncedAt && (
                <p className="text-[11.5px] text-[#5c6c8a]">
                  Last checked {new Date(calendar.lastSyncedAt).toLocaleString()}
                </p>
              )}
              <p className="text-[12px] text-[#8c9bb8]">
                Default coffee hours are Mon–Fri 9:30–4:30 minus your busy times. Want to narrow
                specific days?{" "}
                <button
                  type="button"
                  onClick={() => setMode("manual")}
                  className="text-[#7aa2f7] underline underline-offset-2 hover:text-[#73daca] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
                >
                  Set preferred windows
                </button>
                .
              </p>
            </div>
          ) : calendar?.configured === false ? (
            <div className="border border-[#e0b878]/40 bg-[#e0b878]/10 px-3.5 py-2.5 text-[12px] text-[#e0b878]">
              Google OAuth isn&apos;t configured in this environment yet — switch to{" "}
              <button
                type="button"
                onClick={() => setMode("manual")}
                className="underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
              >
                Pick hours manually
              </button>
              .
            </div>
          ) : (
            <a
              href="/api/calendar/google/connect"
              className="pixel-btn inline-flex items-center justify-center px-4"
            >
              Connect Google Calendar
            </a>
          )}

          {calendar?.syncStatus === "revoked" && (
            <p className="text-[12px] text-[#e0b878]">
              Calendar access was revoked. Reconnect above so Tertius can read free/busy windows.
            </p>
          )}
        </section>
      ) : (
        <section className="pixel-panel space-y-4 px-4 pb-5 pt-5 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-dos text-[21px] uppercase tracking-[0.08em] text-[#e2eaf6]">
              Next 4 weeks · Mon–Fri
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={selectMiddayWindows}
                className="font-dos text-[15px] uppercase tracking-[0.06em] text-[#73daca] hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
              >
                Noon only
              </button>
              <span className="text-[#5c6c8a]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={selectAllWindows}
                className="font-dos text-[15px] uppercase tracking-[0.06em] text-[#7aa2f7] hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
              >
                All
              </button>
              <span className="text-[#5c6c8a]" aria-hidden="true">
                ·
              </span>
              <button
                type="button"
                onClick={clearAllWindows}
                className="font-dos text-[15px] uppercase tracking-[0.06em] text-[#8c9bb8] hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca]"
              >
                Clear
              </button>
            </div>
          </div>

          <p className="text-pretty text-[12px] leading-relaxed text-[#8c9bb8]">
            {calendar?.connected
              ? "Optional: narrow the weekday windows Tertius uses alongside your connected calendar."
              : "Your weekly pattern rolls forward automatically. If a week has no open windows, we'll send one quiet Friday text so you can update or pause anytime."}
          </p>

          <table className="w-full table-fixed text-left">
            <thead>
              <tr className="font-dos text-[15px] uppercase tracking-[0.06em] text-[#8c9bb8]">
                <th className="w-[84px] pb-2.5 pr-1 font-normal sm:w-[98px]">Window</th>
                {DAYS.map((d) => (
                  <th key={d.weekday} className="pb-2.5 text-center font-normal">
                    {d.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#243154]/60">
              {WINDOWS.map((w) => (
                <tr key={w.id}>
                  <td className="font-dos py-2 pr-1 text-[15px] whitespace-nowrap text-[#e2eaf6] sm:text-[17px]">
                    {w.label}
                  </td>
                  {DAYS.map((d) => {
                    const key = `${d.weekday}:${w.id}`;
                    const on = selected.has(key);
                    return (
                      <td key={key} className="px-0.5 py-1.5 text-center">
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleCell(key)}
                          className={`font-dos inline-flex h-11 w-full items-center justify-center border text-[15px] uppercase tracking-[0.04em] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#73daca] ${
                            on
                              ? "border-[#7aa2f7] bg-[#7aa2f7]/22 text-[#cfe0ff]"
                              : "border-[#243154] bg-[#06080f]/80 text-[#5c6c8a] hover:border-[#7aa2f7]/50 hover:text-[#8c9bb8]"
                          }`}
                        >
                          {on ? "On" : "—"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </AppShell>
  );
}
