"use client";

import Link from "next/link";

const STEPS = [
  { step: 1, label: "Chat with Tertius", href: "/interview" },
  { step: 2, label: "Edit & Approve Bio", href: "/profile" },
  { step: 3, label: "Calendar & Hours", href: "/availability" },
];

export function OnboardingSteps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <div className="mb-5 flex items-center gap-2 text-[11px]">
      {STEPS.map((s, idx) => {
        const active = s.step === current;
        const done = s.step < current;
        return (
          <div key={s.step} className="flex items-center gap-2">
            <Link
              href={s.href}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition ${
                active
                  ? "border border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                  : done
                    ? "border border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                    : "border border-white/10 bg-white/5 text-slate-400 hover:text-slate-200"
              }`}
            >
              <span className="font-mono text-[10px]">{done ? "✓" : s.step}</span>
              <span>{s.label}</span>
            </Link>
            {idx < STEPS.length - 1 && <span className="text-slate-600">→</span>}
          </div>
        );
      })}
    </div>
  );
}
