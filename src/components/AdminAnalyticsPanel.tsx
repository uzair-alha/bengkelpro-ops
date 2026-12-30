"use client";

import { useState } from "react";
import { formatCategoryLabel, formatRupiah } from "@/lib/types";

export interface AdminAnalyticsData {
  dailySeries: Array<{
    date: string;
    label: string;
    units: number;
    revenueServices: number;
    revenueParts: number;
    totalRevenue: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    count: number;
    revenue: number;
  }>;
  vehicleDistribution: Array<{
    type: string;
    count: number;
    percentage: number;
  }>;
  revenueSplit: {
    services: number;
    parts: number;
    servicesPct: number;
    partsPct: number;
  };
  mechanicPerformance: Array<{
    id: string;
    fullName: string;
    pit: string;
    units: number;
    serviceRevenue: number;
    commissionIdr: number;
  }>;
}

export function AdminAnalyticsPanel({ analytics }: { analytics: AdminAnalyticsData }) {
  const [metric, setMetric] = useState<"revenue" | "units">("revenue");

  // Default highlight on peak revenue day (matching V3 Unslopped single-accent chart!)
  const peakIdx = analytics.dailySeries.reduce(
    (best, d, i, arr) => (d.totalRevenue > (arr[best]?.totalRevenue ?? 0) ? i : best),
    0
  );
  const [selectedIdx, setSelectedIdx] = useState<number>(peakIdx);

  const maxVal = Math.max(
    1,
    ...analytics.dailySeries.map((d) => (metric === "revenue" ? d.totalRevenue : d.units))
  );
  const selectedDay = analytics.dailySeries[selectedIdx] ?? analytics.dailySeries[0];
  const sortedMechanics = [...analytics.mechanicPerformance].sort(
    (a, b) => b.commissionIdr - a.commissionIdr || b.units - a.units
  );
  const maxComm = Math.max(1, ...sortedMechanics.map((m) => m.commissionIdr));

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Main Hero Chart (2/3 width = 8 cols): 6 neutral bars + 1 single vermilion active bar */}
      <div className="border border-[var(--border-hairline)] bg-white p-6 lg:col-span-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-medium text-[var(--fg-ink)]">
              Omzet harian 7 hari terakhir
            </h2>
            {selectedDay && (
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {selectedDay.label}: {formatRupiah(selectedDay.totalRevenue)} ({selectedDay.units}{" "}
                unit · Jasa {formatRupiah(selectedDay.revenueServices)} · Suku cadang{" "}
                {formatRupiah(selectedDay.revenueParts)})
              </p>
            )}
          </div>

          <div className="inline-flex shrink-0 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMetric("revenue")}
              className={`whitespace-nowrap px-3 py-1.5 font-medium transition-colors ${
                metric === "revenue"
                  ? "bg-white text-[var(--fg-ink)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
              }`}
            >
              Omzet
            </button>
            <button
              type="button"
              onClick={() => setMetric("units")}
              className={`whitespace-nowrap px-3 py-1.5 font-medium transition-colors ${
                metric === "units"
                  ? "bg-white text-[var(--fg-ink)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
              }`}
            >
              Unit motor
            </button>
          </div>
        </div>

        {/* Quiet Sharp Bar Plot */}
        <div className="mt-8 grid grid-cols-7 items-end gap-2.5 border-b border-[var(--border-strong)] pb-0 sm:gap-4">
          {analytics.dailySeries.map((day, idx) => {
            const val = metric === "revenue" ? day.totalRevenue : day.units;
            const heightPct = val === 0 ? 0 : Math.max(8, Math.round((val / maxVal) * 100));
            const isSelected = idx === selectedIdx;
            return (
              <button
                key={day.date}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className="group flex flex-col items-center gap-2 focus:outline-none"
              >
                <span
                  className={`tabular-nums text-[11px] ${
                    isSelected
                      ? "font-medium text-[var(--accent-brake)]"
                      : "text-[var(--fg-muted)]"
                  }`}
                >
                  {metric === "revenue"
                    ? `${(day.totalRevenue / 1000000).toFixed(1)}jt`
                    : `${day.units}`}
                </span>
                <div className="flex h-52 w-full items-end">
                  <div
                    style={{ height: val === 0 ? "2px" : `${heightPct}%` }}
                    className={`w-full transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-brake)]"
                        : "bg-[var(--bar-neutral)] group-hover:bg-[#bfbcb2]"
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 grid grid-cols-7 gap-2.5 text-center sm:gap-4">
          {analytics.dailySeries.map((day, idx) => (
            <span
              key={day.date}
              className={`text-[11px] ${
                idx === selectedIdx
                  ? "font-medium text-[var(--fg-ink)]"
                  : "text-[var(--fg-muted)]"
              }`}
            >
              {day.label}
            </span>
          ))}
        </div>

        {/* Quiet 7-Day Split & Category Summary Line */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--fg-sec)]">
          <span>
            Rasio 7 hari: Jasa servis {analytics.revenueSplit.servicesPct}% (
            {formatRupiah(analytics.revenueSplit.services)}) · Suku cadang{" "}
            {analytics.revenueSplit.partsPct}% ({formatRupiah(analytics.revenueSplit.parts)})
          </span>
          <div className="flex flex-wrap gap-3 text-[var(--fg-muted)]">
            {analytics.categoryBreakdown.slice(0, 3).map((cat) => (
              <span key={cat.category}>
                {formatCategoryLabel(cat.category)} ({cat.count})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Narrow Ranked List (4 cols): Mechanic Commission 20% + Vehicle Mix */}
      <div className="flex flex-col justify-between border border-[var(--border-hairline)] bg-white p-6 lg:col-span-4">
        <div>
          <h3 className="text-base font-medium text-[var(--fg-ink)]">
            Komisi mekanik (20% jasa)
          </h3>
          <div className="mt-4 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
            {sortedMechanics.map((mech) => {
              const barPct = Math.max(10, Math.round((mech.commissionIdr / maxComm) * 100));
              return (
                <div key={mech.id} className="py-3.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium text-[var(--fg-ink)]">{mech.fullName}</span>
                    <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                      {formatRupiah(mech.commissionIdr)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                    {mech.pit} · {mech.units} unit
                  </p>
                  <div className="mt-2 h-1 w-full bg-[var(--bg-raised)]">
                    <div style={{ width: `${barPct}%` }} className="h-full bg-[var(--fg-ink)]" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 border-t border-[var(--border-hairline)] pt-5">
          <h4 className="text-sm font-medium text-[var(--fg-ink)]">Distribusi motor 7 hari</h4>
          <div className="mt-3 space-y-2.5 text-xs">
            {analytics.vehicleDistribution.map((v) => (
              <div key={v.type} className="flex items-center justify-between">
                <span className="text-[var(--fg-sec)]">{v.type}</span>
                <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                  {v.count} unit ({v.percentage}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
