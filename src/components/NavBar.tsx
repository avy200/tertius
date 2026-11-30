"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/home", label: "Home" },
  { href: "/interview", label: "Chat" },
  { href: "/profile", label: "Bio" },
  { href: "/availability", label: "Hours" },
  { href: "/settings", label: "Settings" },
];

export function NavBar() {
  const pathname = usePathname();
  return (
    <header className="shrink-0 z-20 border-b-2 border-[#243154] bg-[#06080f]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[540px] items-center justify-between gap-2 px-4 py-2.5 sm:px-5">
        <Link href="/home" className="chrome-title shrink-0 text-[13px] leading-none uppercase">
          TERTIUS
        </Link>
        <nav aria-label="Main navigation" className="flex items-center gap-0.5 sm:gap-2">
          {LINKS.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`font-dos inline-flex min-h-[40px] items-center px-1.5 text-[15px] uppercase tracking-[0.05em] transition sm:px-2 sm:text-[17px] ${
                  active
                    ? "border-b-2 border-[#73daca] text-[#73daca]"
                    : "text-[#8c9bb8] hover:text-[#e2eaf6]"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
