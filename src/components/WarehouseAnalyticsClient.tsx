"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { WarehouseGuard } from "@/components/WarehouseGuard";
import {
  formatDateId,
  formatNumberId,
  formatRackLabel,
  formatRupiah,
  StaffSession,
} from "@/lib/types";

interface WarehouseAnalyticsData {
  serverToday: string;
  summary: {
    totalSku: number;
    healthyCount: number;
    warningCount: number;
    criticalCount: number;
    totalUnits: number;
    totalCostValue: number;
    totalRetailValue: number;
    potentialMargin: number;
    restockEstimateCost: number;
    issued7dUnits: number;
    issued7dValue: number;
    issued7dRequests: number;
  };
  byCategory: Array<{
    category: string;
    label: string;
    skuCount: number;
    totalUnits: number;
    costValue: number;
    criticalCount: number;
  }>;
  fastMoving: Array<{
    id: string;
    sku: string;
    part_name: string;
    rack_location: string;
    unit: string;
    totalIssuedQty: number;
    totalIssuedValue: number;
    current_stock: number;
    minimum_stock: number;
  }>;
  restockPriority: Array<{
    id: string;
    sku: string;
    part_name: string;
    categoryLabel: string;
    rack_location: string;
    unit: string;
    current_stock: number;
    minimum_stock: number;
    ratioPct: number;
    status: "CRITICAL" | "WARNING";
    suggestedOrderQty: number;
    estimatedCost: number;
  }>;
}

function WarehouseAnalyticsInner({ session }: { session: StaffSession }) {
  const [data, setData] = useState<WarehouseAnalyticsData | null>(null);

  const loadAnalytics = useCallback(async () => {
    try {
      const res = await fetch("/api/warehouse/analytics");
      if (res.ok) setData(await res.json());
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadAnalytics();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadAnalytics]);

  const maxCategoryValue = Math.max(
    1,
    ...(data?.byCategory.map((c) => c.costValue) ?? [1])
  );
  const maxFastQty = Math.max(
    1,
    ...(data?.fastMoving.map((f) => f.totalIssuedQty) ?? [1])
  );
  const healthyPct =
    data && data.summary.totalSku > 0
      ? Math.round((data.summary.healthyCount / data.summary.totalSku) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header Band */}
      <div className="flex flex-col gap-3 border border-[var(--border-hairline)] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[var(--fg-muted)]">
            {data?.serverToday ? `${formatDateId(data.serverToday)} · ` : ""}
            {session.fullName}
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
            Dashboard analitik stok barang
          </h1>
        </div>
        <Link
          href="/gudang/katalog"
          className="shrink-0 bg-[var(--fg-ink)] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
        >
          Kelola & catat restock
        </Link>
      </div>

      {/* 4-Column Ruled KPI Strip */}
      <div className="grid divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Nilai persediaan (modal)</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--fg-ink)]">
            {formatRupiah(data?.summary.totalCostValue ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">
            Potensi margin {formatRupiah(data?.summary.potentialMargin ?? 0)}
          </p>
        </div>

        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Kesehatan stok rak</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--fg-ink)]">
            {healthyPct}% aman
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">
            {data?.summary.healthyCount ?? 0} aman ·{" "}
            <span className="font-medium text-[var(--accent-brake)]">
              {data?.summary.criticalCount ?? 0} kritis
            </span>{" "}
            dari {data?.summary.totalSku ?? 0} SKU
          </p>
        </div>

        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Keluar ke pit (7 hari)</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--fg-ink)]">
            {formatNumberId(data?.summary.issued7dUnits ?? 0)} unit
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">
            {data?.summary.issued7dRequests ?? 0} transaksi ·{" "}
            {formatRupiah(data?.summary.issued7dValue ?? 0)}
          </p>
        </div>

        <div className="p-5">
          <span className="text-xs text-[var(--fg-muted)]">Estimasi belanja restock</span>
          <p className="tabular-nums mt-1.5 text-2xl font-medium text-[var(--accent-brake)]">
            {formatRupiah(data?.summary.restockEstimateCost ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[var(--fg-sec)]">
            Target pengisian {data?.summary.criticalCount ?? 0} SKU kritis ke 2x batas min
          </p>
        </div>
      </div>

      {/* 2-Column Analytical Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Category Valuation Bar Chart */}
        <div className="border border-[var(--border-hairline)] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
            <h2 className="text-base font-medium text-[var(--fg-ink)]">
              Distribusi nilai & unit per kategori
            </h2>
            <span className="tabular-nums text-xs text-[var(--fg-muted)]">
              Total {formatNumberId(data?.summary.totalUnits ?? 0)} unit fisik
            </span>
          </div>

          <div className="mt-5 space-y-4">
            {(data?.byCategory ?? []).map((cat) => {
              const pct = Math.max(4, Math.round((cat.costValue / maxCategoryValue) * 100));
              return (
                <div key={cat.category} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-[var(--fg-ink)]">{cat.label}</span>
                      <span className="text-[var(--fg-muted)]">
                        {cat.skuCount} SKU · {formatNumberId(cat.totalUnits)} unit
                      </span>
                      {cat.criticalCount > 0 && (
                        <span className="font-medium text-[var(--accent-brake)]">
                          · {cat.criticalCount} kritis
                        </span>
                      )}
                    </div>
                    <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                      {formatRupiah(cat.costValue)}
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-[var(--bg-canvas)]">
                    <div
                      className={`h-full transition-all duration-500 ${
                        cat.criticalCount > 0 ? "bg-[var(--accent-brake)]" : "bg-[var(--fg-ink)]"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fast-Moving Parts Leaderboard */}
        <div className="border border-[var(--border-hairline)] bg-white p-6 lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
            <h2 className="text-base font-medium text-[var(--fg-ink)]">
              Suku cadang cepat keluar
            </h2>
            <span className="text-xs text-[var(--fg-muted)]">30 hari terakhir</span>
          </div>

          {!data || data.fastMoving.length === 0 ? (
            <p className="py-10 text-center text-sm text-[var(--fg-muted)]">
              Belum ada data pengeluaran suku cadang dalam 30 hari terakhir.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-[var(--border-hairline)]">
              {data.fastMoving.map((item) => {
                const barPct = Math.max(8, Math.round((item.totalIssuedQty / maxFastQty) * 100));
                const isCritical = item.current_stock <= item.minimum_stock;
                return (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-medium text-[var(--fg-ink)]">
                        {item.part_name}
                      </p>
                      <span className="tabular-nums shrink-0 text-xs font-medium text-[var(--fg-ink)]">
                        {item.totalIssuedQty} {item.unit} keluar
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs text-[var(--fg-muted)]">
                      <span>
                        {formatRackLabel(item.rack_location)} ·{" "}
                        {formatRupiah(item.totalIssuedValue)}
                      </span>
                      <span
                        className={
                          isCritical ? "font-medium text-[var(--accent-brake)]" : ""
                        }
                      >
                        Sisa {item.current_stock} {item.unit}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full bg-[var(--bg-canvas)]">
                      <div
                        className="h-full bg-[var(--fg-ink)]"
                        style={{ width: `${barPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Restock Priority Table */}
      <div className="border border-[var(--border-hairline)] bg-white p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
          <div>
            <h2 className="text-base font-medium text-[var(--fg-ink)]">
              Prioritas restock & pemantauan batas minimum
            </h2>
            <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
              Menampilkan SKU yang berada di bawah atau mendekati batas aman (1,5x stok minimum)
            </p>
          </div>
          <span className="tabular-nums text-xs text-[var(--fg-muted)]">
            {data?.restockPriority.length ?? 0} SKU perlu perhatian
          </span>
        </div>

        {!data || data.restockPriority.length === 0 ? (
          <p className="py-8 text-center text-sm text-[var(--fg-muted)]">
            Seluruh stok rak berada pada level aman di atas batas minimum.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs font-medium text-[var(--fg-muted)]">
                  <th className="py-3 pr-4 font-medium">Suku cadang</th>
                  <th className="px-3 py-3 font-medium">Rak</th>
                  <th className="px-3 py-3 font-medium">Level stok</th>
                  <th className="px-3 py-3 text-right font-medium">Saran order</th>
                  <th className="py-3 pl-3 text-right font-medium">Estimasi biaya beli</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {data.restockPriority.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--bg-canvas)]/60">
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-[var(--fg-ink)]">{item.part_name}</p>
                      <p className="text-xs text-[var(--fg-muted)]">
                        {item.sku} · {item.categoryLabel}
                      </p>
                    </td>
                    <td className="px-3 py-3.5 text-xs font-medium text-[var(--fg-ink)]">
                      {formatRackLabel(item.rack_location)}
                    </td>
                    <td className="px-3 py-3.5">
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span
                          className={`tabular-nums font-medium ${
                            item.status === "CRITICAL"
                              ? "text-[var(--accent-brake)]"
                              : "text-[var(--status-warn-fg)]"
                          }`}
                        >
                          {item.current_stock} / min {item.minimum_stock} {item.unit}
                        </span>
                        <span
                          className={`text-[11px] font-medium ${
                            item.status === "CRITICAL"
                              ? "text-[var(--accent-brake)]"
                              : "text-[var(--status-warn-fg)]"
                          }`}
                        >
                          {item.status === "CRITICAL" ? "Kritis" : "Menipis"}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-36 bg-[var(--bg-canvas)]">
                        <div
                          className={`h-full ${
                            item.status === "CRITICAL"
                              ? "bg-[var(--accent-brake)]"
                              : "bg-[var(--status-warn-fg)]"
                          }`}
                          style={{ width: `${item.ratioPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-xs font-medium text-[var(--fg-ink)]">
                      +{item.suggestedOrderQty} {item.unit}
                    </td>
                    <td className="tabular-nums py-3.5 pl-3 text-right font-medium text-[var(--fg-ink)]">
                      {formatRupiah(item.estimatedCost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function WarehouseAnalyticsClient() {
  return (
    <WarehouseGuard>{(session) => <WarehouseAnalyticsInner session={session} />}</WarehouseGuard>
  );
}
