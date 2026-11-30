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
    <main className="font-dos-mono relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-4 pb-5 pt-4 sm:px-5 sm:pb-7 sm:pt-6">
      <VaporwaveBackdrop />

      <header className="mx-auto flex w-full max-w-[400px] items-baseline justify-between gap-3">
        <p className="chrome-title text-[20px] leading-none sm:text-[24px]">TERTIUS</p>
        <p className="font-dos text-[17px] leading-none tracking-[0.14em] text-[#8c9bb8]">
          NYC / TOKYO
        </p>
      </header>

      {/* Open mobile stage so the pixel skyline & sunset breathe above the card */}
      <div className="min-h-[100px] flex-1" aria-hidden="true" />

      <section
        aria-label="Sign in or join Tertius"
        className="pixel-panel mx-auto w-full max-w-[400px] px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6"
      >
        <h1 className="phosphor font-dos text-balance text-[29px] leading-[1.04] text-[#e2eaf6] sm:text-[33px]">
          Curated 45-minute coffee&nbsp;chats out&nbsp;of&nbsp;office.
        </h1>
        <p className="mt-2.5 text-pretty text-[12.5px] leading-[1.5] text-[#8c9bb8]">
          Tertius is an AI that matches coworkers for great conversations. It gets to know you,
          then finds someone worth meeting and a time that suits you&nbsp;both.
        </p>

        {step === "phone" ? (
          <form onSubmit={requestCode} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="phone-input" className="sr-only">
                Mobile number
              </label>
              <input
                id="phone-input"
                type="tel"
                autoComplete="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Mobile number"
                className="pixel-input font-dos px-3.5 text-[22px] tracking-wide"
              />
              {error && (
                <p role="alert" className="font-dos mt-2 text-[17px] text-[#e0939b]">
                  {error}
                </p>
              )}
            </div>

            <button type="submit" disabled={loading} className="pixel-btn px-4">
              {loading ? "Sending..." : "Send SMS code"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="code-input"
                className="font-dos block text-[16px] leading-none text-[#8c9bb8]"
              >
                Code sent to {phone}
              </label>
              <input
                id="code-input"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6 digits"
                className="pixel-input font-dos mt-2 px-3.5 text-center text-[32px] tracking-[0.28em] placeholder:text-[20px] placeholder:tracking-[0.1em]"
              />
              {devHint && (
                <p className="font-dos mt-2 text-[17px] text-[#e0b878]">{devHint}</p>
              )}
              {error && (
                <p role="alert" className="font-dos mt-2 text-[17px] text-[#e0939b]">
                  {error}
                </p>
              )}
            </div>

            <button type="submit" disabled={loading} className="pixel-btn px-4">
              {loading ? "Checking..." : "Verify code"}
            </button>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setCode("");
                setStep("phone");
              }}
              className="pixel-link min-h-[44px] w-full"
            >
              Use another number
            </button>
          </form>
        )}

        <p className="font-dos mt-3.5 text-[14.5px] leading-snug text-[#6a7c9e]">
          One-way SMS · Calendar optional · Pause anytime.
        </p>
      </section>
    </main>
  );
}
