import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SBI Sarthi — Your Personal AI Banker",
  description:
    "An agentic AI personal banker for every Indian. Honest, proactive, zero-effort banking — powered by agentic AI.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
