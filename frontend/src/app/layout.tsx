import type { Metadata } from "next";

import { BRANDING } from "@/lib/branding";

import "./globals.css";

export const metadata: Metadata = {
  title: `${BRANDING.appName} — Flipkart Fee Audit & Claim Copilot`,
  description: BRANDING.tagline,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
