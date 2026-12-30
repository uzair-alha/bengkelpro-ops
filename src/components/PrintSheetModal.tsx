"use client";

import type { ReactNode } from "react";
import { Printer, X } from "lucide-react";

interface PrintSheetModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

export function PrintSheetModal({
  open,
  title,
  subtitle,
  onClose,
  children,
}: PrintSheetModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden border border-[var(--dark-border)] bg-white shadow-xl">
        <div className="no-print flex items-center justify-between gap-4 bg-[var(--dark-surface)] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="truncate text-base font-medium tracking-tight">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-neutral-400">{subtitle}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 bg-[var(--accent-brake)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)]"
            >
              <Printer className="h-4 w-4" strokeWidth={1.5} />
              Cetak
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal cetak"
              className="inline-flex h-9 w-9 items-center justify-center bg-[var(--alert-brake-bg)] text-[var(--alert-brake-fg)] transition-colors hover:bg-red-200"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-[var(--bg-canvas)] p-4 sm:p-6">
          <div
            id="print-sheet-content"
            className="mx-auto max-w-2xl border border-[var(--border-hairline)] bg-white p-6 text-[var(--fg-ink)] sm:p-8"
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
