"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/home", label: "Home" },
  { href: "/interview", label: "Interview" },
  { href: "/profile", label: "Profile" },
  { href: "/availability", label: "Hours" },
  { href: "/settings", label: "Settings" },
];

export function NavBar() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-20 border-b border-fuchsia-500/20 bg-[#0c0618]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
        <Link href="/home" className="chrome-title text-sm font-bold uppercase">
          TERTIUS
        </Link>
        <nav className="flex items-center gap-3 text-xs">
          {LINKS.map((l) => {
            const active = pathname === l.href;
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-2 py-1 transition ${
                  active
                    ? "bg-fuchsia-500/20 text-cyan-300"
                    : "text-slate-300 hover:text-white"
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
