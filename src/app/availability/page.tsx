"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";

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

export default function AvailabilityPage() {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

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
        if (!d?.availabilityRules) return;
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
        <h1 className="text-xl font-semibold text-white">Weekly Coffee Windows (New York)</h1>
        <p className="mt-1 text-xs leading-relaxed text-slate-400">
          Open windows mean better matches, and Tertius only ever proposes 45-minute times inside them. We never read your calendar.
        </p>

        <div className="mt-6 overflow-x-auto rounded-xl border border-white/10 bg-slate-900/70 p-4">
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
                              ? "bg-cyan-500/30 text-cyan-200 border border-cyan-400"
                              : "bg-black/40 text-slate-500 border border-white/10 hover:border-white/25"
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

        <div className="mt-5 flex items-center justify-between">
          <span className="text-xs text-emerald-400">{saved ? "Windows saved." : ""}</span>
          <button
            onClick={save}
            disabled={saving}
            className="rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Windows"}
          </button>
        </div>
      </main>
    </div>
  );
}
