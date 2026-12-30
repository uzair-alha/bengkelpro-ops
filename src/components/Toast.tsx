"use client";

import { Check, AlertCircle, X } from "lucide-react";

export interface ToastMessage {
  id: number;
  type: "success" | "error";
  text: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div className="no-print fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`flex items-start gap-3 border bg-white px-4 py-3 shadow-sm ${
            t.type === "success"
              ? "border-[var(--border-strong)] text-[var(--fg-ink)]"
              : "border-red-300 text-[var(--alert-brake-fg)]"
          }`}
        >
          {t.type === "success" ? (
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-ready-fg)]" strokeWidth={1.75} />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--alert-brake-fg)]" strokeWidth={1.75} />
          )}
          <p className="flex-1 text-sm leading-snug">{t.text}</p>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Hapus notifikasi"
            className="p-0.5 text-neutral-400 transition-colors hover:text-[var(--fg-ink)]"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      ))}
    </div>
  );
}
