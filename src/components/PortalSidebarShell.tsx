"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";

export interface SidebarItem {
  id: string;
  label: string;
  group?: string;
  icon?: ReactNode;
  href?: string;
  count?: string | number;
  active?: boolean;
  onClick?: () => void;
}

interface PortalSidebarShellProps {
  roleLabel: string;
  divisionLabel?: string | null;
  userName: string;
  avatarSrc?: string;
  items: SidebarItem[];
  onLogout: () => void;
  children: ReactNode;
}

export function PortalSidebarShell({
  roleLabel,
  divisionLabel,
  userName,
  avatarSrc,
  items,
  onLogout,
  children,
}: PortalSidebarShellProps) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Preserve item order while grouping consecutive items under their category label
  const groupedSections: Array<{ group: string | null; items: SidebarItem[] }> = [];
  for (const item of items) {
    const g = item.group ?? null;
    const last = groupedSections[groupedSections.length - 1];
    if (last && last.group === g) {
      last.items.push(item);
    } else {
      groupedSections.push({ group: g, items: [item] });
    }
  }

  function renderNavItems(onItemSelect?: () => void) {
    return (
      <nav className="flex-1 space-y-5 overflow-y-auto py-5">
        {groupedSections.map((section, sectionIdx) => (
          <div key={section.group ?? `section-${sectionIdx}`}>
            {section.group && (
              <p className="mb-1.5 px-6 text-[10px] font-medium uppercase tracking-[0.14em] text-white/40">
                {section.group}
              </p>
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive =
                  item.active !== undefined
                    ? item.active
                    : item.href
                      ? pathname === item.href
                      : false;

                const baseClass = `relative flex w-full items-center justify-between gap-3 px-6 py-2.5 text-left text-sm ${
                  isActive
                    ? "bg-white font-medium text-[#111110]"
                    : "text-white/70 hover:bg-white/[0.06] hover:text-white"
                }`;

                const content = (
                  <>
                    {isActive && (
                      <span className="absolute top-0 bottom-0 left-0 w-[3px] bg-[var(--accent-brake)]" />
                    )}
                    <span className="flex min-w-0 items-center gap-3">
                      {item.icon && (
                        <span
                          className={`shrink-0 ${
                            isActive ? "text-[var(--accent-brake)]" : "text-white/45"
                          }`}
                        >
                          {item.icon}
                        </span>
                      )}
                      <span className={`truncate ${isActive ? "text-[#111110]" : ""}`}>
                        {item.label}
                      </span>
                    </span>
                    {item.count !== undefined && item.count !== "" && (
                      <span
                        className={`tabular-nums shrink-0 text-xs ${
                          isActive
                            ? "font-semibold text-[var(--accent-brake)]"
                            : "text-white/45"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </>
                );

                if (item.href) {
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={onItemSelect}
                      className={baseClass}
                    >
                      {content}
                    </Link>
                  );
                }

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.onClick?.();
                      onItemSelect?.();
                    }}
                    className={baseClass}
                  >
                    {content}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--fg-ink)]">
      {/* Desktop Dark Carbon Left Sidebar (256px) */}
      <aside className="no-print sticky top-0 hidden h-screen w-[256px] shrink-0 flex-col border-r border-white/10 bg-[#141413] text-white lg:flex">
        <div className="border-b border-white/10 px-6 py-5">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-white"
          >
            <BrandMark size={28} inverted />
            <span>BengkelPro</span>
          </Link>
          <p className="mt-1.5 text-xs text-white/50">
            {roleLabel}
            {divisionLabel ? ` · ${divisionLabel}` : ""}
          </p>
        </div>

        {renderNavItems()}

        <div className="border-t border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            {avatarSrc && (
              <img
                src={avatarSrc}
                alt={userName}
                className="h-9 w-9 shrink-0 border border-white/15 object-cover"
              />
            )}
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{userName}</p>
              <p className="truncate text-xs text-white/50">{divisionLabel || roleLabel}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/55">
            <Link href="/beranda" className="transition-colors hover:text-white">
              Beranda
            </Link>
            <span className="text-white/25">·</span>
            <Link href="/" className="transition-colors hover:text-white">
              Ringkasan
            </Link>
            <span className="text-white/25">·</span>
            <button
              type="button"
              onClick={onLogout}
              className="transition-colors hover:text-[#FF6B52]"
            >
              Keluar
            </button>
          </div>

          <a
            href="https://github.com/uzair-alha"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 block text-[11px] font-medium text-white/55 transition-colors hover:text-white"
          >
            Built by uzair-alha
          </a>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar (< 1024px) */}
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-[#141413] px-4 text-white lg:hidden">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Menu portal"
              className="flex h-9 w-9 items-center justify-center border border-white/15 bg-white/5 text-white"
            >
              {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <BrandMark size={24} inverted />
              <div className="min-w-0">
                <span className="block truncate text-sm font-semibold text-white">
                  BengkelPro
                </span>
                <span className="block truncate text-[11px] text-white/55">
                  {roleLabel}
                  {divisionLabel ? ` · ${divisionLabel}` : ""}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="border border-white/25 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
          >
            Keluar
          </button>
        </header>

        {/* Mobile Drawer */}
        {drawerOpen && (
          <div className="no-print border-b border-white/10 bg-[#141413] text-white lg:hidden">
            {renderNavItems(() => setDrawerOpen(false))}
            <div className="flex items-center justify-between border-t border-white/10 px-6 py-3 text-xs text-white/60">
              <span>{userName}</span>
              <div className="flex items-center gap-3">
                <Link
                  href="/beranda"
                  onClick={() => setDrawerOpen(false)}
                  className="hover:text-white"
                >
                  Beranda
                </Link>
                <Link
                  href="/"
                  onClick={() => setDrawerOpen(false)}
                  className="hover:text-white"
                >
                  Ringkasan
                </Link>
              </div>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        <footer className="no-print border-t border-[var(--border-hairline)] bg-white px-4 py-4 text-xs text-[var(--fg-muted)] sm:px-6 lg:hidden">
          <div className="flex items-center justify-between">
            <span>BengkelPro Ops</span>
            <a
              href="https://github.com/uzair-alha"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[var(--fg-ink)]"
            >
              Built by uzair-alha
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
