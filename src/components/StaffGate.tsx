"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { ROLE_LABEL_ID, StaffRole, StaffSession } from "@/lib/types";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";

export interface DemoStaffAccount {
  label: string;
  subtitle: string;
  email: string;
  pin: string;
}

interface StaffGateProps {
  requiredRole: StaffRole;
  title: string;
  description: string;
  heroImage: string;
  heroImageAlt: string;
  heroCaption: string;
  demoAccounts: DemoStaffAccount[];
  onAuthenticated: (session: StaffSession) => void;
}

export function getStaffSessionKey(role: StaffRole): string {
  return `bengkelpro_staff_session_${role}`;
}

export function loadStaffSession(role: StaffRole): StaffSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(getStaffSessionKey(role));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StaffSession;
    if (parsed && parsed.role === role && parsed.id) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStaffSession(session: StaffSession): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(getStaffSessionKey(session.role), JSON.stringify(session));
}

export function clearStaffSession(role: StaffRole): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(getStaffSessionKey(role));
}

export function StaffGate({
  requiredRole,
  title,
  description,
  heroImage,
  heroImageAlt,
  heroCaption,
  demoAccounts,
  onAuthenticated,
}: StaffGateProps) {
  const [email, setEmail] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const existing = loadStaffSession(requiredRole);
    if (existing) {
      onAuthenticated(existing);
    }
  }, [requiredRole, onAuthenticated]);

  async function submitCredentials(nextEmail: string, nextPin: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/staff/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: nextEmail,
          pin: nextPin,
          requiredRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal masuk ke portal staf.");
        return;
      }
      saveStaffSession(data.session);
      onAuthenticated(data.session);
    } catch {
      setError("Koneksi ke server bermasalah. Silakan coba beberapa saat lagi.");
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    submitCredentials(email, pin);
  }

  function handleQuickDemo(acc: DemoStaffAccount) {
    setEmail(acc.email);
    setPin(acc.pin);
    submitCredentials(acc.email, acc.pin);
  }

  const roleLabel = ROLE_LABEL_ID[requiredRole];

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)]">
      <header className="border-b border-[var(--border-hairline)] bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[var(--fg-ink)]"
          >
            <BrandMark size={32} />
            <span>BengkelPro</span>
          </Link>
          <div className="flex items-center gap-5 text-xs text-[var(--fg-sec)]">
            <Link href="/beranda" className="transition-colors hover:text-[var(--fg-ink)]">
              Beranda
            </Link>
            <Link href="/" className="transition-colors hover:text-[var(--fg-ink)]">
              Ringkasan sistem
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
        {/* Sharp 0px Split Hero Desktop (5 col photo + 7 col form) & Compact Mobile Card */}
        <div className="overflow-hidden border border-[var(--border-hairline)] bg-white md:grid md:grid-cols-12">
          {/* Mobile top accent hairline */}
          <div className="h-1 w-full bg-[var(--fg-ink)] md:hidden" />

          {/* Desktop Left Hero Photo Panel */}
          <div className="relative hidden min-h-[520px] flex-col justify-end overflow-hidden bg-[var(--dark-surface)] md:col-span-5 md:flex">
            <img
              src={heroImage}
              alt={heroImageAlt}
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />

            <div className="relative z-10 p-6 text-white">
              <p className="text-xs text-neutral-300">{roleLabel}</p>
              <p className="mt-1.5 text-xl font-medium leading-snug">{title}</p>
              <p className="mt-2 text-xs leading-relaxed text-neutral-300">{heroCaption}</p>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="p-6 sm:p-8 md:col-span-7 md:p-10">
            <div className="mb-6">
              <p className="text-xs text-[var(--fg-muted)]">Akses divisi · {roleLabel}</p>
              <h1 className="mt-2 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                {title}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--fg-sec)] md:hidden">{description}</p>
              <p className="mt-1.5 hidden text-sm text-[var(--fg-sec)] md:block">
                Masuk menggunakan email staf dan PIN 4 digit divisi Anda.
              </p>
            </div>

            {error && (
              <div className="mb-5 flex items-start gap-2.5 border border-red-300 bg-[var(--alert-brake-bg)] px-4 py-3 text-sm text-[var(--alert-brake-fg)]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="staff-email"
                  className="mb-1.5 block text-xs font-medium text-[var(--fg-sec)]"
                >
                  Email staf
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@bengkelpro.id"
                  className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm text-[var(--fg-ink)] outline-none transition-colors focus:border-[var(--fg-ink)]"
                />
              </div>

              <div>
                <label
                  htmlFor="staff-pin"
                  className="mb-1.5 block text-xs font-medium text-[var(--fg-sec)]"
                >
                  PIN akses (4 digit)
                </label>
                <div className="relative">
                  <input
                    id="staff-pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                    placeholder="4 digit PIN"
                    className="w-full border border-[var(--border-strong)] bg-white py-2.5 pr-11 pl-3.5 text-sm tracking-widest text-[var(--fg-ink)] outline-none transition-colors focus:border-[var(--fg-ink)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((s) => !s)}
                    aria-label={showPin ? "Sembunyikan PIN" : "Lihat PIN"}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1.5 text-[var(--fg-muted)] transition-colors hover:text-[var(--fg-ink)]"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                    ) : (
                      <Eye className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[var(--fg-ink)] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
              >
                {loading ? "Memverifikasi kredensial..." : `Masuk portal ${roleLabel.toLowerCase()}`}
              </button>
            </form>

            {/* Quiet 1-click Demo Block */}
            <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
              <p className="mb-2.5 text-xs font-medium text-[var(--fg-muted)]">
                Akses cepat akun demo
              </p>
              <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                {demoAccounts.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickDemo(acc)}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--fg-ink)]">
                        {acc.label}
                      </p>
                      <p className="truncate text-[11px] text-[var(--fg-muted)]">
                        {acc.subtitle} · {acc.email} · PIN {acc.pin}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-medium text-[var(--accent-brake)]">
                      Masuk
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <SiteFooter compact />
    </div>
  );
}
