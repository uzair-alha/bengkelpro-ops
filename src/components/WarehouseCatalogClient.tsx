"use client";

import { useCallback, useEffect, useState } from "react";
import { WarehouseGuard } from "@/components/WarehouseGuard";
import { ModalFrame } from "@/components/ModalFrame";
import { ToastMessage, ToastStack } from "@/components/Toast";
import {
  formatNumberId,
  formatPartCategoryLabel,
  formatRackLabel,
  formatRupiah,
  SparePartItem,
  StaffSession,
} from "@/lib/types";

interface CatalogResponse {
  parts: SparePartItem[];
  summary: {
    totalSku: number;
    criticalCount: number;
    totalUnits: number;
    totalInventoryValue: number;
  };
}

function WarehouseCatalogInner({ session }: { session: StaffSession }) {
  const [data, setData] = useState<CatalogResponse | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [onlyCritical, setOnlyCritical] = useState(false);
  const [restockTarget, setRestockTarget] = useState<SparePartItem | null>(null);
  const [addQty, setAddQty] = useState("10");
  const [costPrice, setCostPrice] = useState("");
  const [supplierNote, setSupplierNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const loadCatalog = useCallback(async () => {
    try {
      const res = await fetch("/api/warehouse/parts");
      if (res.ok) setData(await res.json());
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadCatalog();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadCatalog]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden || restockTarget) return;
      void loadCatalog();
    }, 8000);
    return () => clearInterval(timer);
  }, [restockTarget, loadCatalog]);

  function openRestock(part: SparePartItem) {
    setRestockTarget(part);
    setAddQty("10");
    setCostPrice(String(part.cost_price));
    setSupplierNote("");
  }

  async function handleRestockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!restockTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/warehouse/parts/${restockTarget.id}/stock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addQuantity: Number(addQty) || 0,
          costPrice: Number(costPrice) || undefined,
          supplierNote,
          staffName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menyimpan stok masuk.");
        return;
      }
      pushToast(
        "success",
        `Stok ${restockTarget.part_name} ditambah +${addQty} ${restockTarget.unit}.`
      );
      setRestockTarget(null);
      await loadCatalog();
    } catch {
      pushToast("error", "Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  const categories = Array.from(
    new Set((data?.parts ?? []).map((p) => p.category).filter(Boolean))
  ).sort();

  const filteredParts = (data?.parts ?? []).filter((p) => {
    const isCritical = Number(p.current_stock) <= Number(p.minimum_stock);
    if (onlyCritical && !isCritical) return false;
    if (categoryFilter !== "ALL" && p.category !== categoryFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      p.part_name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.rack_location.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      formatPartCategoryLabel(p.category).toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header Band */}
      <div className="border border-[var(--border-hairline)] bg-white px-6 py-5">
        <p className="text-xs text-[var(--fg-muted)]">Inventori suku cadang</p>
        <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
          Katalog master & pemetaan stok rak
        </h1>
      </div>

      {/* 3-Column Ruled Summary Strip */}
      <div className="grid divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Total SKU aktif</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--fg-ink)]">
            {data?.summary.totalSku ?? 0} item
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">
            Total fisik {formatNumberId(data?.summary.totalUnits ?? 0)} unit
          </p>
        </div>
        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Stok kritis</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--accent-brake)]">
            {data?.summary.criticalCount ?? 0} SKU
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">Pada atau di bawah batas minimum</p>
        </div>
        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Nilai persediaan (harga beli)</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--fg-ink)]">
            {formatRupiah(data?.summary.totalInventoryValue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">Tersimpan di seluruh rak gudang</p>
        </div>
      </div>

      {/* Search + Parts Table */}
      <div className="border border-[var(--border-hairline)] bg-white p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama part, SKU, atau rak"
              className="h-[40px] w-full border border-[var(--border-strong)] px-3.5 text-sm outline-none focus:border-[var(--fg-ink)] sm:max-w-xs"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter kategori suku cadang"
              className="h-[40px] border border-[var(--border-strong)] bg-white pl-3.5 pr-8 text-xs font-medium text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
            >
              <option value="ALL">Semua kategori ({data?.parts.length ?? 0})</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {formatPartCategoryLabel(cat)}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setOnlyCritical((v) => !v)}
            className={`h-[40px] shrink-0 border px-4 text-xs font-medium transition-colors ${
              onlyCritical
                ? "border-[var(--accent-brake)] bg-[var(--accent-brake)] text-white"
                : "border-[var(--border-strong)] bg-white text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
            }`}
          >
            {onlyCritical ? "Menampilkan stok kritis" : "Filter stok kritis"}
          </button>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--fg-muted)]">
                <th className="py-3 pr-4 font-medium">Suku cadang</th>
                <th className="px-3 py-3 font-medium">Rak</th>
                <th className="px-3 py-3 font-medium">Stok / min</th>
                <th className="px-3 py-3 text-right font-medium">Harga beli</th>
                <th className="px-3 py-3 text-right font-medium">Harga jual</th>
                <th className="py-3 pl-3 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {filteredParts.map((part) => {
                const isCritical = Number(part.current_stock) <= Number(part.minimum_stock);
                return (
                  <tr key={part.id} className="hover:bg-[var(--bg-canvas)]">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        {part.photo_url ? (
                          <img
                            src={part.photo_url}
                            alt={part.part_name}
                            className="h-11 w-11 shrink-0 border border-[var(--border-hairline)] object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] text-[11px] font-medium text-[var(--fg-muted)]">
                            {part.rack_location.replace(/^Rak\s+/i, "")}
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-[var(--fg-ink)]">{part.part_name}</p>
                          <p className="text-xs text-[var(--fg-muted)]">
                            {part.sku} · {formatPartCategoryLabel(part.category)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs font-medium text-[var(--fg-ink)]">
                      {formatRackLabel(part.rack_location)}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-xs">
                      <span
                        className={
                          isCritical
                            ? "font-medium text-[var(--accent-brake)]"
                            : "font-medium text-[var(--fg-ink)]"
                        }
                      >
                        {part.current_stock} {part.unit}
                      </span>
                      <span className="ml-1.5 text-[var(--fg-muted)]">
                        / min {part.minimum_stock}
                      </span>
                      {isCritical && (
                        <span className="ml-2 text-[11px] font-medium text-[var(--accent-brake)]">
                          Kritis
                        </span>
                      )}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-xs text-[var(--fg-sec)]">
                      {formatRupiah(part.cost_price)}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right font-medium text-[var(--fg-ink)]">
                      {formatRupiah(part.selling_price)}
                    </td>
                    <td className="py-3.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => openRestock(part)}
                        className="border border-[var(--border-strong)] bg-white px-3.5 py-1.5 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-raised)]"
                      >
                        Stok masuk
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Restock Modal */}
      <ModalFrame
        open={Boolean(restockTarget)}
        title="Catat penerimaan stok masuk"
        subtitle={
          restockTarget
            ? `${restockTarget.part_name} (${restockTarget.sku} · ${formatRackLabel(restockTarget.rack_location)})`
            : ""
        }
        onClose={() => setRestockTarget(null)}
      >
        {restockTarget && (
          <form onSubmit={handleRestockSubmit} className="space-y-4">
            <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs text-[var(--fg-sec)]">
              Stok saat ini:{" "}
              <span className="font-medium text-[var(--fg-ink)]">
                {restockTarget.current_stock} {restockTarget.unit}
              </span>{" "}
              (minimum {restockTarget.minimum_stock} {restockTarget.unit})
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                  Jumlah barang masuk ({restockTarget.unit})
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={addQty}
                  onChange={(e) => setAddQty(e.target.value)}
                  className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                  Harga beli terbaru (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Nomor surat jalan / supplier (opsional)
              </label>
              <input
                type="text"
                value={supplierNote}
                onChange={(e) => setSupplierNote(e.target.value)}
                placeholder="SJ-2026-884 · PT Mitra Part Nusantara"
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              />
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className="bg-[var(--fg-ink)] px-5 py-2.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
              >
                {saving ? "Menyimpan..." : "Simpan stok masuk"}
              </button>
            </div>
          </form>
        )}
      </ModalFrame>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export function WarehouseCatalogClient() {
  return (
    <WarehouseGuard>{(session) => <WarehouseCatalogInner session={session} />}</WarehouseGuard>
  );
}
