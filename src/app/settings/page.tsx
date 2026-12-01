"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";

export default function SettingsPage() {
  const router = useRouter();
  const [status, setStatus] = useState<string>("active");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
    setError(null);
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
            ? "Paused—no new invites until you resume."
            : "Opted out—you won't be matched again."
      );
    } else {
      setError("Could not update status. Try again.");
    }
  }

  async function deleteAll() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/settings", { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete account.");
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete account.");
      setDeleting(false);
    }
  }

  async function signOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/");
  }

  return (
    <AppShell size="sm">
      <div className="flex min-h-full flex-col justify-center py-2">
        <section className="pixel-panel space-y-5 px-5 pb-5 pt-6 sm:px-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h1 className="phosphor font-dos text-[30px] leading-none text-[#e2eaf6]">
                Settings &amp; privacy
              </h1>
              <span
                className={`pixel-chip ${
                  status === "active" ? "pixel-chip-mint" : "pixel-chip-amber"
                }`}
              >
                {status === "opted_out" ? "Opted out" : status}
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
          {error && (
            <p role="alert" className="font-dos text-[17px] text-[#e08289]">
              {error}
            </p>
          )}

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => updateStatus(status === "paused" ? "active" : "paused")}
              className="pixel-btn flex-1 px-4"
            >
              {status === "paused" ? "Resume matching" : "Pause matching"}
            </button>
            <button type="button" onClick={signOut} className="pixel-btn-secondary px-4">
              Sign out
            </button>
          </div>

          <div className="border-t border-[#243154] pt-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="pixel-btn-danger w-full px-4"
              >
                Opt out &amp; delete all data
              </button>
            ) : (
              <div className="space-y-3 border border-[#e08289]/40 bg-[#78242e]/15 p-3.5">
                <p className="text-[12.5px] leading-relaxed text-[#f0b4b9]">
                  Permanently delete your profile, transcripts, and intro history? This cannot be
                  undone.
                </p>
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={deleteAll}
                    disabled={deleting}
                    className="pixel-btn-danger flex-1 px-3"
                  >
                    {deleting ? "Deleting…" : "Yes, delete all"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                    className="pixel-btn-secondary px-4"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
