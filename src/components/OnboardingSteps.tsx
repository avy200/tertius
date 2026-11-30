"use client";

import Link from "next/link";

const STEPS = [
  { step: 1, label: "Chat", href: "/interview" },
  { step: 2, label: "Bio", href: "/profile" },
  { step: 3, label: "Hours", href: "/availability" },
];

export function OnboardingSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <nav aria-label="Onboarding progress" className="mb-5 flex flex-wrap items-center gap-2">
      {STEPS.map((s, idx) => {
        const active = s.step === current;
        const done = s.step < current;
        return (
          <div key={s.step} className="flex items-center gap-2">
            <Link
              href={s.href}
              className={`pixel-chip min-h-[34px] transition ${
                active
                  ? "pixel-chip-blue"
                  : done
                    ? "pixel-chip-mint"
                    : "hover:border-[#7aa2f7]/50 hover:text-[#e2eaf6]"
              }`}
            >
              <span>{done ? "✓" : `0${s.step}`}</span>
              <span>{s.label}</span>
            </Link>
            {idx < STEPS.length - 1 && (
              <span className="font-dos text-[16px] text-[#5c6c8a]" aria-hidden="true">
                /
              </span>
            )}
          </div>
        );
      })}
    </nav>
  );
}
