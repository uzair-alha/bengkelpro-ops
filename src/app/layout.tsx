import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "BengkelPro Ops | Sistem Manajemen Operasional Bengkel Motor Modern",
  description:
    "Platform operasional bengkel motor terintegrasi: booking online, inspeksi 9 titik, work order pit mekanik, approval suku cadang digital, kontrol gudang, dan kasir.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={inter.variable}>
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--fg-ink)] antialiased">
        {children}
      </body>
    </html>
  );
}
