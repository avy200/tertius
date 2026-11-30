"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

const VaporwaveBackdrop = dynamic(() => import("@/components/VaporwaveBackdrop"), {
  ssr: false,
});

export default function LandingPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [devHint, setDevHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Auto-redirect returning users who already have an active session cookie
  useEffect(() => {
    fetch("/api/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated) {
          router.replace(d.person?.name ? "/home" : "/interview");
        }
      })
      .catch(() => {});
  }, [router]);

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send code");
      if (data.phone) setPhone(data.phone);
      if (data.devCode) setDevHint(`Dev code: ${data.devCode}`);
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Invalid code");
      router.push(data.isNewUser ? "/interview" : "/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center px-5 py-12">
      <VaporwaveBackdrop />

      <div className="vapor-card w-full max-w-md rounded-2xl p-7">
        <p className="text-xs uppercase tracking-[0.25em] text-cyan-300">
          Tertius Iungens · Herald Square
        </p>
        <h1 className="chrome-title mt-2 text-4xl font-black uppercase">TERTIUS</h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Curated 45-minute coffee chats across disciplines. One real handle in common,
          one meaningful gap to bridge. Rank stays at the door.
        </p>

        {step === "phone" ? (
          <form onSubmit={requestCode} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-fuchsia-300">
                Mobile Phone (Sign in or join)
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="(646) 555-0101"
                className="mt-1.5 w-full rounded-lg border border-fuchsia-500/30 bg-black/50 px-3.5 py-2.5 text-sm text-white outline-none focus:border-cyan-400"
              />
            </div>
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-fuchsia-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? "Sending SMS code..." : "Continue with SMS Code"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium uppercase tracking-wider text-cyan-300">
                Enter 6-Digit SMS Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="mt-1.5 w-full rounded-lg border border-cyan-500/40 bg-black/50 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-white outline-none focus:border-fuchsia-400"
              />
            </div>
            {devHint && (
              <p className="rounded-md bg-cyan-950/60 px-3 py-1.5 font-mono text-xs text-cyan-300">
                {devHint}
              </p>
            )}
            {error && <p className="text-xs text-rose-400">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-gradient-to-r from-cyan-500 to-fuchsia-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Enter the Salon"}
            </button>
            <button
              type="button"
              onClick={() => setStep("phone")}
              className="w-full text-xs text-slate-400 hover:text-white"
            >
              Use a different number
            </button>
          </form>
        )}

        <p className="mt-6 border-t border-white/10 pt-4 text-[11px] text-slate-400">
          Send-only SMS. Optional read-only calendar free/busy. Leave or pause anytime.
        </p>
      </div>
    </main>
  );
}
