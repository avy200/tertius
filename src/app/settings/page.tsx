"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NavBar } from "@/components/NavBar";

export default function SettingsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<string>("active");
  const [msg, setMsg] = useState<string | null>(null);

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
        if (d?.person) setStatus(d.person.status);
      });
  }, [router]);

  async function updateStatus(next: "active" | "paused" | "opted_out") {
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (res.ok) {
      setStatus(next);
      setMsg(
        next === "active"
          ? "Active again—you're back in the room."
          : next === "paused"
            ? "Paused—no proposals until you resume."
            : "Opted out—removed from snapshots immediately."
      );
    }
  }

  async function deleteAll() {
    if (!confirm("Delete your profile, transcripts, and intros and opt out permanently?")) return;
    await fetch("/api/settings", { method: "DELETE" });
    router.push("/");
  }

  async function signOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/");
  }

  return (
    <div className="min-h-screen bg-[#0c0618]">
      <NavBar />
      <main className="mx-auto max-w-md space-y-5 px-4 py-8">
        <div className="rounded-2xl border border-white/15 bg-slate-900/80 p-6 space-y-4">
          <h1 className="text-xl font-semibold text-white">Settings & Privacy</h1>
          <p className="text-xs text-slate-400">
            Current status: <span className="font-semibold text-cyan-300">{status}</span>. Leave, pause, or resume anytime without explanation.
          </p>
          {msg && <p className="rounded-md bg-cyan-950/60 p-2.5 text-xs text-cyan-200">{msg}</p>}

          <div className="flex gap-2">
            <button
              onClick={() => updateStatus(status === "paused" ? "active" : "paused")}
              className="flex-1 rounded-lg border border-cyan-400/50 py-2.5 text-sm font-semibold text-cyan-200 hover:bg-cyan-500/10"
            >
              {status === "paused" ? "Resume Matching" : "Pause Matching"}
            </button>
            <button
              onClick={signOut}
              className="rounded-lg border border-white/15 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/5"
            >
              Sign Out
            </button>
          </div>

          <div className="border-t border-white/10 pt-4">
            <button
              onClick={deleteAll}
              className="w-full rounded-lg border border-rose-500/40 bg-rose-950/30 py-2.5 text-xs font-semibold text-rose-300 hover:bg-rose-950/60"
            >
              Opt Out & Delete Profile, Transcripts & Intros
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
