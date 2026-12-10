import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { resolveViewerSession } from "@/lib/security/session";

const geistSans = localFont({
  src: "./fonts/Geist-Variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "MedSurge — Predictive Medicine Supply & Redistribution",
  description:
    "Decision layer for medicine stockout prediction, expiry intelligence, emergency holds, and smart resource redistribution.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { viewerId } = await resolveViewerSession();

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <AppShell currentViewerId={viewerId}>{children}</AppShell>
      </body>
    </html>
  );
}
