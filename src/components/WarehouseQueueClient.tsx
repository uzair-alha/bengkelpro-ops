"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { WarehouseGuard } from "@/components/WarehouseGuard";
import { ToastMessage, ToastStack } from "@/components/Toast";
import { formatDateTimeWib, formatRackLabel, formatRupiah, StaffSession } from "@/lib/types";

interface WarehouseItemRow {
  id: string;
  quantity: number;
  unit_price: number;
  status: string;
  reason_notes: string | null;
  approved_at: string | null;
  issued_at: string | null;
  created_at: string;
  spare_parts: {
    id: string;
    sku: string;
    part_name: string;
    category: string;
    rack_location: string;
    current_stock: number;
    minimum_stock: number;
    unit: string;
    photo_url?: string | null;
  } | null;
  requester: { full_name: string; assigned_pit: string | null } | null;
  work_orders: {
    spk_number: string;
    assigned_pit: string;
    motorcycles: { plate_number: string; brand: string; model_name: string } | null;
    customers?: { full_name: string } | null;
  } | null;
}

interface WarehouseQueueData {
  requestedQueue: WarehouseItemRow[];
  pendingApprovalQueue: WarehouseItemRow[];
  issuedToday: WarehouseItemRow[];
  criticalPartsCount: number;
  criticalParts: Array<{
    id: string;
    sku: string;
    part_name: string;
    rack_location: string;
    current_stock: number;
    minimum_stock: number;
    unit: string;
  }>;
}

function WarehouseQueueInner({ session }: { session: StaffSession }) {
  const [data, setData] = useState<WarehouseQueueData | null>(null);
  const [activeTab, setActiveTab] = useState<"ready" | "pending" | "issued">("ready");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const loadQueue = useCallback(async () => {
    try {
      const res = await fetch("/api/warehouse/queue");
      if (res.ok) setData(await res.json());
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadQueue();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadQueue]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      void loadQueue();
    }, 8000);
    return () => clearInterval(timer);
  }, [loadQueue]);

  async function handleIssuePart(item: WarehouseItemRow) {
    setBusyId(item.id);
    try {
      const res = await fetch("/api/warehouse/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId: item.id,
          staffName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menyerahkan suku cadang.");
        return;
      }
      pushToast(
        "success",
        `${item.spare_parts?.part_name} diserahkan ke ${item.work_orders?.assigned_pit}. Sisa stok: ${json.remainingStock}.`
      );
      await loadQueue();
    } catch {
      pushToast("error", "Gagal menghubungi server gudang.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Band */}
      <div className="border border-[var(--border-hairline)] bg-white px-6 py-5">
        <p className="text-xs text-[var(--fg-muted)]">
          Gudang suku cadang · {session.fullName}
        </p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
          Antrean pengeluaran suku cadang
        </h1>
      </div>

      {/* Quiet Critical Stock Notice */}
      {data && data.criticalPartsCount > 0 && (
        <div className="flex flex-col gap-3 border border-[var(--border-hairline)] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[var(--accent-brake)]">
              {data.criticalPartsCount} SKU berada pada atau di bawah batas stok minimum
            </p>
            <p className="mt-1 text-xs text-[var(--fg-sec)]">
              {data.criticalParts
                .map(
                  (p) =>
                    `${p.part_name} (sisa ${p.current_stock} ${p.unit}, ${formatRackLabel(p.rack_location)})`
                )
                .join(" · ")}
            </p>
          </div>
          <Link
            href="/gudang/katalog"
            className="shrink-0 bg-[var(--fg-ink)] px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800"
          >
            Catat restock
          </Link>
        </div>
      )}

      {/* Main Queue Ledger */}
      <div className="border border-[var(--border-hairline)] bg-white">
        <div className="flex gap-7 overflow-x-auto border-b border-[var(--border-hairline)] px-6">
          <button
            type="button"
            onClick={() => setActiveTab("ready")}
            className={`relative shrink-0 py-3.5 text-sm transition-colors ${
              activeTab === "ready"
                ? "font-medium text-[var(--fg-ink)]"
                : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
            }`}
          >
            Siap diserahkan ({data?.requestedQueue.length ?? 0})
            {activeTab === "ready" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("pending")}
            className={`relative shrink-0 py-3.5 text-sm transition-colors ${
              activeTab === "pending"
                ? "font-medium text-[var(--fg-ink)]"
                : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
            }`}
          >
            Menunggu pelanggan ({data?.pendingApprovalQueue.length ?? 0})
            {activeTab === "pending" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("issued")}
            className={`relative shrink-0 py-3.5 text-sm transition-colors ${
              activeTab === "issued"
                ? "font-medium text-[var(--fg-ink)]"
                : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
            }`}
          >
            Diserahkan hari ini ({data?.issuedToday.length ?? 0})
            {activeTab === "issued" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
            )}
          </button>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {activeTab === "ready" && (
            !data || data.requestedQueue.length === 0 ? (
              <p className="p-10 text-center text-sm text-[var(--fg-muted)]">
                Antrean pengeluaran gudang kosong. Permintaan baru yang disetujui pelanggan muncul
                otomatis di sini.
              </p>
            ) : (
              data.requestedQueue.map((item) => {
                const stock = Number(item.spare_parts?.current_stock ?? 0);
                const minStock = Number(item.spare_parts?.minimum_stock ?? 0);
                const isCriticalStock = stock <= minStock;
                const isInsufficient = stock < Number(item.quantity ?? 1);

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between"
                  >
                    <div className="flex items-start gap-4">
                      {item.spare_parts?.photo_url && (
                        <img
                          src={item.spare_parts.photo_url}
                          alt={item.spare_parts.part_name}
                          className="h-16 w-16 shrink-0 border border-[var(--border-hairline)] object-cover"
                        />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                          <span className="font-medium text-[var(--fg-ink)]">
                            {formatRackLabel(item.spare_parts?.rack_location)}
                          </span>
                          <span>·</span>
                          <span>
                            {item.work_orders?.assigned_pit} ({item.work_orders?.spk_number})
                          </span>
                          <span>·</span>
                          <span className="font-medium text-[var(--status-ready-fg)]">
                            Disetujui pelanggan
                          </span>
                          {isCriticalStock && (
                            <>
                              <span>·</span>
                              <span className="font-medium text-[var(--accent-brake)]">
                                Stok kritis
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="mt-1.5 text-base font-medium text-[var(--fg-ink)]">
                          {item.spare_parts?.part_name} ({item.quantity}{" "}
                          {item.spare_parts?.unit || "pcs"})
                        </h3>
                        <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                          SKU {item.spare_parts?.sku} · Diminta{" "}
                          {item.requester?.full_name || "Mekanik"} · Unit{" "}
                          {item.work_orders?.motorcycles?.plate_number} (
                          {item.work_orders?.motorcycles?.brand}{" "}
                          {item.work_orders?.motorcycles?.model_name})
                        </p>
                        <p className="mt-1 text-xs text-[var(--fg-muted)]">
                          Stok di rak:{" "}
                          <span
                            className={
                              isCriticalStock
                                ? "font-medium text-[var(--accent-brake)]"
                                : "font-medium text-[var(--fg-ink)]"
                            }
                          >
                            {stock} {item.spare_parts?.unit}
                          </span>{" "}
                          · Nilai {formatRupiah(item.unit_price * item.quantity)}
                        </p>
                        {isInsufficient && (
                          <p className="mt-1 text-xs font-medium text-[var(--accent-brake)]">
                            Stok di rak tidak mencukupi untuk penyerahan. Lakukan restock terlebih
                            dahulu.
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyId === item.id || isInsufficient}
                      onClick={() => handleIssuePart(item)}
                      className="shrink-0 bg-[var(--accent-brake)] px-5 py-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {busyId === item.id
                        ? "Memproses..."
                        : isInsufficient
                          ? "Stok tidak mencukupi"
                          : "Serahkan suku cadang"}
                    </button>
                  </div>
                );
              })
            )
          )}

          {activeTab === "pending" && (
            !data || data.pendingApprovalQueue.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                Tidak ada usulan suku cadang yang sedang menunggu konfirmasi pelanggan.
              </p>
            ) : (
              data.pendingApprovalQueue.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-xs text-[var(--fg-muted)]">
                      {item.work_orders?.spk_number} · {item.work_orders?.assigned_pit} ·{" "}
                      {formatRackLabel(item.spare_parts?.rack_location)}
                    </p>
                    <p className="mt-1 text-sm font-medium text-[var(--fg-ink)]">
                      {item.spare_parts?.part_name} ({item.quantity} {item.spare_parts?.unit})
                    </p>
                    <p className="text-xs text-[var(--fg-sec)]">
                      Motor {item.work_orders?.motorcycles?.plate_number} ·{" "}
                      {item.work_orders?.customers?.full_name}
                    </p>
                  </div>
                  <span className="text-xs text-[var(--status-warn-fg)]">
                    Tahan barang hingga pelanggan menyetujui
                  </span>
                </div>
              ))
            )
          )}

          {activeTab === "issued" && (
            !data || data.issuedToday.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                Belum ada suku cadang yang diserahkan ke pit hari ini.
              </p>
            ) : (
              data.issuedToday.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-[var(--fg-ink)]">
                      {item.spare_parts?.part_name} ({item.quantity} {item.spare_parts?.unit})
                    </p>
                    <p className="text-xs text-[var(--fg-sec)]">
                      {formatRackLabel(item.spare_parts?.rack_location)} ke{" "}
                      {item.work_orders?.assigned_pit} ({item.work_orders?.spk_number} ·{" "}
                      {item.work_orders?.motorcycles?.plate_number})
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <span className="text-xs font-medium text-[var(--status-ready-fg)]">
                      Stok terpotong
                    </span>
                    <p className="text-[11px] text-[var(--fg-muted)]">
                      {formatDateTimeWib(item.issued_at)}
                    </p>
                  </div>
                </div>
              ))
            )
          )}
        </div>
      </div>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export function WarehouseQueueClient() {
  return (
    <WarehouseGuard>{(session) => <WarehouseQueueInner session={session} />}</WarehouseGuard>
  );
}
