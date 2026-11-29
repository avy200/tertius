import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TERTIUS — The Third Who Joins",
  description: "Curated cross-disciplinary coffee chats, one handle and one gap.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0618",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#0c0618] text-slate-100 antialiased selection:bg-fuchsia-500/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
