"use client";

import React from "react";
import dynamic from "next/dynamic";
import { NavBar } from "@/components/NavBar";

const VaporwaveBackdrop = dynamic(() => import("@/components/VaporwaveBackdrop"), {
  ssr: false,
});

interface AppShellProps {
  children: React.ReactNode;
  /** Pinned above the internal scroll viewport (e.g., onboarding steps or screen title). */
  top?: React.ReactNode;
  /** Pinned at the bottom of the app window (e.g., chat composer or primary save CTA). */
  footer?: React.ReactNode;
  /** Enable the 3D NYC×Tokyo backdrop (used on /home only). */
  backdrop?: boolean;
  /** Narrow mini-app (`sm` = 440px), standard (`md` = 540px), or wide presentation (`lg` = 960px). */
  size?: "sm" | "md" | "lg";
  /** Hide the authenticated app NavBar (used on public presentation pages like /blueprint). */
  hideNav?: boolean;
}

/**
 * Single-window application shell (100dvh, zero outer document scroll).
 * Behaves like a native mobile app on phones and a sleek centered mini-app on desktop:
 * only the inner content pane scrolls.
 */
export function AppShell({
  children,
  top,
  footer,
  backdrop = false,
  size = "md",
  hideNav = false,
}: AppShellProps) {
  const maxW =
    size === "sm" ? "max-w-[440px]" : size === "lg" ? "max-w-[960px]" : "max-w-[540px]";

  return (
    <div
      className={`font-dos-mono relative flex h-[100dvh] w-full flex-col overflow-hidden ${
        backdrop ? "" : "bg-[#06080f]"
      }`}
    >
      {backdrop && <VaporwaveBackdrop />}
      {!hideNav && <NavBar />}

      <div className={`mx-auto flex min-h-0 w-full ${maxW} flex-1 flex-col overflow-hidden`}>
        {top && <div className="shrink-0 px-4 pt-4 pb-2 sm:px-5">{top}</div>}

        <main className="app-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {children}
        </main>

        {footer && (
          <div className="shrink-0 border-t-2 border-[#243154] bg-[#06080f]/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
