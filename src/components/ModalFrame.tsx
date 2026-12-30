"use client";

import type { ReactNode } from "react";
import { X } from "lucide-react";

interface ModalFrameProps {
  open: boolean;
  title: string;
  subtitle?: string;
  maxWidthClass?: string;
  onClose: () => void;
  children: ReactNode;
}

export function ModalFrame({
  open,
  title,
  subtitle,
  maxWidthClass = "max-w-xl",
  onClose,
  children,
}: ModalFrameProps) {
  if (!open) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden border border-[var(--dark-border)] bg-white shadow-xl`}
      >
        <div className="flex items-center justify-between gap-4 bg-[var(--dark-surface)] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="truncate text-base font-medium tracking-tight">{title}</h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-neutral-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--alert-brake-bg)] text-[var(--alert-brake-fg)] transition-colors hover:bg-red-200"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
