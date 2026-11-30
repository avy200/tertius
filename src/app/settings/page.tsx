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
    <div className="font-dos-mono min-h-screen bg-[#06080f]">
      <NavBar />
      <main className="mx-auto max-w-[420px] px-4 py-8 sm:px-5">
        <section className="pixel-panel space-y-5 px-5 pb-5 pt-6 sm:px-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
                Settings &amp; privacy
              </h1>
              <span
                className={`pixel-chip ${
                  status === "paused" ? "pixel-chip-amber" : "pixel-chip-mint"
                }`}
              >
                {status}
              </span>
            </div>
            <p className="mt-2 text-pretty text-[12.5px] leading-relaxed text-[#8c9bb8]">
              Leave, pause, or resume matching anytime without explanation.
            </p>
          </div>

          {msg && (
            <p className="border border-[#73daca]/40 bg-[#73daca]/10 p-3 text-[12.5px] text-[#b4efe4]">
              {msg}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              onClick={() => updateStatus(status === "paused" ? "active" : "paused")}
              className="pixel-btn flex-1 px-4"
            >
              {status === "paused" ? "Resume matching" : "Pause matching"}
            </button>
            <button onClick={signOut} className="pixel-btn-secondary px-4">
              Sign out
            </button>
          </div>

          <div className="border-t border-[#243154] pt-4">
            <button onClick={deleteAll} className="pixel-btn-danger w-full px-4">
              Opt out &amp; delete all data
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
