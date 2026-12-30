"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavSubLink {
  href: string;
  label: string;
}

interface AppNavProps {
  roleLabel: string;
  divisionLabel?: string | null;
  userName?: string;
  subLinks?: NavSubLink[];
  onLogout?: () => void;
}

export function AppNav({
  roleLabel,
  divisionLabel,
  subLinks = [],
  onLogout,
}: AppNavProps) {
  const pathname = usePathname();

  return (
    <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-white text-[var(--fg-ink)]">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href="/beranda"
            className="shrink-0 text-base font-semibold tracking-tight text-[var(--fg-ink)]"
          >
            BengkelPro
          </Link>
          <span className="text-xs text-[var(--border-strong)]">/</span>
          <span className="truncate text-xs text-[var(--fg-muted)]">
            {roleLabel}
            {divisionLabel ? ` · ${divisionLabel}` : ""}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-4 text-xs sm:gap-5">
          <Link
            href="/beranda"
            className="text-[var(--fg-sec)] transition-colors hover:text-[var(--fg-ink)]"
          >
            Beranda
          </Link>
          <Link
            href="/"
            className="hidden text-[var(--fg-sec)] transition-colors hover:text-[var(--fg-ink)] sm:inline"
          >
            Ringkasan
          </Link>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="border border-[var(--border-strong)] px-3 py-1.5 font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-raised)]"
            >
              Keluar
            </button>
          )}
        </div>
      </div>

      {subLinks.length > 0 && (
        <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
          <div className="mx-auto flex max-w-7xl items-center gap-6 overflow-x-auto px-4 sm:px-6 lg:px-8">
            {subLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative shrink-0 py-2.5 text-sm transition-colors ${
                    active
                      ? "font-medium text-[var(--fg-ink)]"
                      : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
