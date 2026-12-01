"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";

const VaporwaveBackdrop = dynamic(() => import("@/components/VaporwaveBackdrop"), {
  ssr: false,
});

function extractUsDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  // Strip leading US country code "1" if pasted as 11 digits
  const trimmed = digits.length >= 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return trimmed.slice(0, 10);
}

function formatUsPhone(digits: string): string {
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)})${digits.slice(3)}`;
  return `(${digits.slice(0, 3)})${digits.slice(3, 6)}-${digits.slice(6, 10)}`;
}

function isValidUsPhone(digits: string): boolean {
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(digits);
}

export default function LandingPage() {
  const router = useRouter();
  const [phoneDigits, setPhoneDigits] = useState("");
  const [e164Phone, setE164Phone] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [devHint, setDevHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const formattedPhone = formatUsPhone(phoneDigits);
  const phoneValid = isValidUsPhone(phoneDigits);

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

  function handlePhoneChange(e: React.ChangeEvent<HTMLInputElement>) {
    const next = extractUsDigits(e.target.value);
    setPhoneDigits(next);
    if (error) setError(null);
  }

  async function requestCode(e: React.FormEvent) {
    e.preventDefault();
    if (!phoneValid) {
      setError("Enter a valid 10-digit US mobile number.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: `+1${phoneDigits}` }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send code");
      setE164Phone(data.phone ?? `+1${phoneDigits}`);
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
    if (code.length < 4) {
      setError("Enter the verification code.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: e164Phone || `+1${phoneDigits}`, code }),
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
    <main className="font-dos-mono relative flex h-[100dvh] w-full flex-col justify-between overflow-hidden px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-5 sm:pb-7 sm:pt-6">
      <VaporwaveBackdrop />

      <header className="mx-auto flex w-full max-w-[400px] items-baseline justify-between gap-3">
        <p className="chrome-title text-[20px] leading-none sm:text-[24px]">TERTIUS</p>
        <Link
          href="/blueprint"
          className="font-dos text-[17px] leading-none tracking-[0.12em] text-[#73daca] transition hover:text-[#e2eaf6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#73daca]"
        >
          INSIDE TERTIUS ↗
        </Link>
      </header>

      {/* Open mobile stage so the pixel skyline & sunset breathe above the card */}
      <div className="min-h-[100px] flex-1" aria-hidden="true" />

      <section
        aria-label="Sign in or join Tertius"
        className="pixel-panel mx-auto w-full max-w-[400px] px-4 pb-4 pt-5 sm:px-6 sm:pb-5 sm:pt-6"
      >
        <h1 className="phosphor font-dos text-[29px] leading-[1.04] text-[#e2eaf6] sm:text-[33px]">
          Curated 45-minute coffee
          <br />
          chats out of office.
        </h1>
        <p className="mt-2.5 text-pretty text-[12.5px] leading-[1.5] text-[#8c9bb8]">
          Tertius is an AI that matches coworkers for great conversations. It gets to know you,
          then finds someone worth meeting and a time that suits you&nbsp;both.
        </p>

        {step === "phone" ? (
          <form onSubmit={requestCode} noValidate className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="phone-input" className="sr-only">
                Mobile number
              </label>
              <input
                id="phone-input"
                type="tel"
                inputMode="numeric"
                pattern="[0-9()-]*"
                autoComplete="tel-national"
                enterKeyHint="send"
                maxLength={13}
                required
                value={formattedPhone}
                onChange={handlePhoneChange}
                placeholder="Mobile number"
                aria-invalid={phoneDigits.length === 10 && !phoneValid ? "true" : undefined}
                className="pixel-input font-dos px-3.5 text-[22px] tracking-wide"
              />
              {phoneDigits.length === 10 && !phoneValid && !error && (
                <p role="alert" className="font-dos mt-2 text-[17px] text-[#e08289]">
                  Enter a valid US area code and number.
                </p>
              )}
              {error && (
                <p role="alert" className="font-dos mt-2 text-[17px] text-[#e08289]">
                  {error}
                </p>
              )}
            </div>

            <button type="submit" disabled={loading} className="pixel-btn px-4">
              {loading ? "Sending..." : "Send SMS code"}
            </button>
          </form>
        ) : (
          <form onSubmit={verifyCode} noValidate className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="code-input"
                className="font-dos block text-[16px] leading-none text-[#8c9bb8]"
              >
                Code sent to {formattedPhone}
              </label>
              <input
                id="code-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="one-time-code"
                enterKeyHint="go"
                autoFocus
                maxLength={8}
                required
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, "").slice(0, 8));
                  if (error) setError(null);
                }}
                placeholder="Verification code"
                className="pixel-input font-dos mt-2 px-3.5 text-center text-[32px] tracking-[0.28em] placeholder:text-[20px] placeholder:tracking-[0.1em]"
              />
              {devHint && (
                <p className="font-dos mt-2 text-[17px] text-[#e0b878]">{devHint}</p>
              )}
              {error && (
                <p role="alert" className="font-dos mt-2 text-[17px] text-[#e08289]">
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
                setDevHint(null);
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
