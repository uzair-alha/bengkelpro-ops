"use client";

import { useCallback, useEffect, useState } from "react";
import { AdvisorGuard } from "@/components/AdvisorGuard";
import { LicensePlate } from "@/components/LicensePlate";
import { ModalFrame } from "@/components/ModalFrame";
import { ToastMessage, ToastStack } from "@/components/Toast";
import {
  formatDateId,
  formatDateTimeWib,
  formatNumberId,
  INSPECTION_POINTS,
  InspectionCondition,
  StaffSession,
} from "@/lib/types";

interface InspectionPageData {
  motorcycles: Array<{
    id: string;
    plate_number: string;
    brand: string;
    model_name: string;
    current_odometer: number;
    customers: { full_name: string } | null;
  }>;
  inspections: Array<{
    id: string;
    odometer_in: number;
    fuel_level: string;
    body_scratches_notes: string | null;
    inspection_notes: string | null;
    created_at: string;
    motorcycles: {
      plate_number: string;
      brand: string;
      model_name: string;
      customers: { full_name: string } | null;
    } | null;
    advisor: { full_name: string } | null;
    [key: string]: unknown;
  }>;
}

const DEFAULT_POINTS: Record<string, InspectionCondition> = {
  tire_wheel: "GOOD",
  brakes: "GOOD",
  electrical_battery: "GOOD",
  lighting: "GOOD",
  engine_oil: "GOOD",
  transmission_oil: "GOOD",
  air_filter: "GOOD",
  cvt_chain: "GOOD",
  suspension: "GOOD",
};

function AdvisorInspectionInner({
  session,
  view,
}: {
  session: StaffSession;
  view: "form" | "history";
}) {
  const [data, setData] = useState<InspectionPageData | null>(null);
  const [motorcycleId, setMotorcycleId] = useState("");
  const [odometerIn, setOdometerIn] = useState("");
  const [fuelLevel, setFuelLevel] = useState("1/2 Tangki");
  const [points, setPoints] = useState<Record<string, InspectionCondition>>(DEFAULT_POINTS);
  const [bodyScratchesNotes, setBodyScratchesNotes] = useState("");
  const [inspectionNotes, setInspectionNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [selectedInspection, setSelectedInspection] = useState<
    InspectionPageData["inspections"][number] | null
  >(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/advisor/queue");
      if (res.ok) {
        const json = await res.json();
        setData({
          motorcycles: json.motorcycles ?? [],
          inspections: json.inspections ?? [],
        });
        if (!motorcycleId && json.motorcycles?.length > 0) {
          setMotorcycleId(json.motorcycles[0].id);
          setOdometerIn(String(json.motorcycles[0].current_odometer || ""));
        }
      }
    } catch {
      // ignore
    }
  }, [motorcycleId]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadData]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!motorcycleId) return;
    setSaving(true);
    try {
      const res = await fetch("/api/advisor/inspections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          motorcycleId,
          advisorId: session.id,
          advisorName: session.fullName,
          odometerIn: Number(odometerIn) || 0,
          fuelLevel,
          ...points,
          bodyScratchesNotes,
          inspectionNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menyimpan hasil inspeksi.");
        return;
      }
      pushToast("success", "Formulir inspeksi fisik 9 titik tersimpan.");
      setPoints(DEFAULT_POINTS);
      setBodyScratchesNotes("");
      setInspectionNotes("");
      await loadData();
    } catch {
      pushToast("error", "Gagal menghubungi server.");
    } finally {
      setSaving(false);
    }
  }

  const filteredInspections = (data?.inspections ?? []).filter((insp) => {
    const q = historyQuery.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      insp.motorcycles?.plate_number,
      insp.motorcycles?.brand,
      insp.motorcycles?.model_name,
      insp.motorcycles?.customers?.full_name,
      insp.advisor?.full_name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return (
    <div className="space-y-6">
      {view === "form" ? (
        <>
          {/* Header Band */}
          <div className="flex flex-col gap-4 border border-[var(--border-hairline)] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-[var(--fg-muted)]">Dokumentasi check-in kendaraan</p>
              <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                Formulir inspeksi fisik 9 titik
              </h1>
            </div>
            <p className="text-xs text-[var(--fg-muted)]">
              Petugas: <span className="font-medium text-[var(--fg-ink)]">{session.fullName}</span>
            </p>
          </div>

          {/* Inspection Form */}
          <form
            onSubmit={handleSubmit}
            className="border border-[var(--border-hairline)] bg-white p-6"
          >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">Kendaraan masuk</label>
            <select
              required
              value={motorcycleId}
              onChange={(e) => {
                const id = e.target.value;
                setMotorcycleId(id);
                const m = data?.motorcycles.find((x) => x.id === id);
                if (m) setOdometerIn(String(m.current_odometer));
              }}
              className="h-[42px] w-full truncate border border-[var(--border-strong)] bg-white pl-3.5 pr-8 text-sm outline-none focus:border-[var(--fg-ink)]"
            >
              {(data?.motorcycles ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.plate_number} · {m.brand} {m.model_name} ({m.customers?.full_name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">Odometer masuk (km)</label>
            <input
              type="number"
              required
              min={0}
              value={odometerIn}
              onChange={(e) => setOdometerIn(e.target.value)}
              className="h-[42px] w-full border border-[var(--border-strong)] px-3.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Indikator bahan bakar
            </label>
            <div className="grid h-[42px] grid-cols-4 gap-1.5">
              {[
                { value: "1/4 Tangki", label: "1/4" },
                { value: "1/2 Tangki", label: "1/2" },
                { value: "3/4 Tangki", label: "3/4" },
                { value: "Penuh", label: "Penuh" },
              ].map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  onClick={() => setFuelLevel(lvl.value)}
                  className={`border text-xs font-medium transition-colors ${
                    fuelLevel === lvl.value
                      ? "border-[var(--fg-ink)] bg-[var(--fg-ink)] text-white"
                      : "border-[var(--border-strong)] bg-white text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
          <h2 className="text-sm font-medium text-[var(--fg-ink)]">
            Checklist kondisi 9 titik vital
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INSPECTION_POINTS.map((pt) => {
              const current = points[pt.key] || "GOOD";
              return (
                <div
                  key={pt.key}
                  className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5"
                >
                  <p className="text-xs font-medium text-[var(--fg-ink)]">{pt.label}</p>
                  <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                    {(["GOOD", "ATTENTION_NEEDED", "CRITICAL_DAMAGE"] as InspectionCondition[]).map(
                      (cond) => {
                        const active = current === cond;
                        const shortLabel =
                          cond === "GOOD"
                            ? "Baik"
                            : cond === "ATTENTION_NEEDED"
                              ? "Perhatian"
                              : "Ganti";
                        const activeStyle =
                          cond === "GOOD"
                            ? "border-[var(--fg-ink)] bg-[var(--fg-ink)] text-white"
                            : cond === "ATTENTION_NEEDED"
                              ? "border-[var(--status-warn-fg)] bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]"
                              : "border-[var(--accent-brake)] bg-[var(--accent-brake)] text-white";
                        return (
                          <button
                            key={cond}
                            type="button"
                            onClick={() => setPoints((prev) => ({ ...prev, [pt.key]: cond }))}
                            className={`border py-1.5 text-[11px] font-medium transition-colors ${
                              active
                                ? activeStyle
                                : "border-[var(--border-hairline)] bg-white text-[var(--fg-sec)] hover:bg-white"
                            }`}
                          >
                            {shortLabel}
                          </button>
                        );
                      }
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Catatan kondisi bodi & lecet awal
            </label>
            <textarea
              rows={2}
              value={bodyScratchesNotes}
              onChange={(e) => setBodyScratchesNotes(e.target.value)}
              placeholder="Bodi kanan mulus, baret halus pada spakbor depan kiri."
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Catatan rekomendasi awal untuk mekanik
            </label>
            <textarea
              rows={2}
              value={inspectionNotes}
              onChange={(e) => setInspectionNotes(e.target.value)}
              placeholder="Mohon cek ketebalan kampas rem depan dan suara CVT saat langsam."
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            />
          </div>
        </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="bg-[var(--accent-brake)] px-6 py-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60"
              >
                {saving ? "Menyimpan inspeksi..." : "Simpan hasil inspeksi 9 titik"}
              </button>
            </div>
          </form>
        </>
      ) : (
        <>
          {/* History Header Band */}
          <div className="flex flex-col gap-4 border border-[var(--border-hairline)] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs text-[var(--fg-muted)]">Arsip check-in kendaraan</p>
              <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                Riwayat inspeksi fisik
              </h1>
            </div>
            <div className="w-full sm:w-72">
              <input
                type="text"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Cari pelat, motor, atau pemilik..."
                aria-label="Cari riwayat inspeksi"
                className="h-[42px] w-full border border-[var(--border-strong)] bg-white px-3.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              />
            </div>
          </div>

          {/* Recent Inspections Log (Compact Master List -> Click for Full 9-Point Modal) */}
          <div className="border border-[var(--border-hairline)] bg-white">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] px-6 py-4">
              <h2 className="text-base font-medium text-[var(--fg-ink)]">
                Daftar hasil pemeriksaan ({filteredInspections.length})
              </h2>
              <span className="text-xs text-[var(--fg-muted)]">
                Klik baris untuk melihat detail 9 titik
              </span>
            </div>
            <div className="divide-y divide-[var(--border-hairline)]">
              {filteredInspections.length === 0 ? (
                <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                  {historyQuery.trim()
                    ? "Tidak ada riwayat inspeksi yang cocok dengan pencarian."
                    : "Belum ada riwayat inspeksi tercatat."}
                </p>
              ) : (
                filteredInspections.map((insp) => {
                  const flagged = INSPECTION_POINTS.filter((pt) => insp[pt.key] !== "GOOD");
                  const hasCritical = flagged.some((pt) => insp[pt.key] === "CRITICAL_DAMAGE");
                  return (
                    <button
                      key={insp.id}
                      type="button"
                      onClick={() => setSelectedInspection(insp)}
                      className="flex w-full flex-col gap-3 px-6 py-4 text-left transition-colors hover:bg-[var(--bg-canvas)]/70 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-4">
                        {insp.motorcycles?.plate_number && (
                          <LicensePlate plate={insp.motorcycles.plate_number} size="sm" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-[var(--fg-ink)]">
                            {insp.motorcycles?.brand} {insp.motorcycles?.model_name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                            {insp.motorcycles?.customers?.full_name || "Pelanggan"} ·{" "}
                            {formatDateId(insp.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 sm:justify-end">
                        <span
                          className={`text-xs font-medium ${
                            flagged.length === 0
                              ? "text-[var(--fg-muted)]"
                              : hasCritical
                                ? "text-[var(--accent-brake)]"
                                : "text-[var(--status-warn-fg)]"
                          }`}
                        >
                          {flagged.length === 0
                            ? "9/9 titik baik"
                            : `${flagged.length} titik perlu perhatian`}
                        </span>
                        <span className="text-xs font-medium text-[var(--fg-ink)] underline underline-offset-4">
                          Detail
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </>
      )}

      {/* Full 9-Point Inspection Detail Modal */}
      <ModalFrame
        open={Boolean(selectedInspection)}
        title="Detail inspeksi fisik 9 titik"
        subtitle={
          selectedInspection
            ? `${selectedInspection.motorcycles?.plate_number || ""} · ${selectedInspection.motorcycles?.brand || ""} ${selectedInspection.motorcycles?.model_name || ""}`
            : undefined
        }
        maxWidthClass="max-w-xl"
        onClose={() => setSelectedInspection(null)}
      >
        {selectedInspection && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] pb-4">
              <div className="flex items-center gap-4">
                {selectedInspection.motorcycles?.plate_number && (
                  <LicensePlate plate={selectedInspection.motorcycles.plate_number} size="sm" />
                )}
                <div>
                  <p className="text-base font-medium text-[var(--fg-ink)]">
                    {selectedInspection.motorcycles?.brand}{" "}
                    {selectedInspection.motorcycles?.model_name}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                    Pemilik: {selectedInspection.motorcycles?.customers?.full_name || "-"} ·
                    Advisor: {selectedInspection.advisor?.full_name || session.fullName}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                    Dicatat: {formatDateTimeWib(selectedInspection.created_at)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-12 gap-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
              <div className="col-span-7">
                <span className="block text-[var(--fg-muted)]">Odometer masuk</span>
                <span className="tabular-nums mt-0.5 block text-sm font-medium text-[var(--fg-ink)]">
                  {formatNumberId(selectedInspection.odometer_in)} km
                </span>
              </div>
              <div className="col-span-5">
                <span className="block text-[var(--fg-muted)]">Indikator bahan bakar</span>
                <span className="mt-0.5 block text-sm font-medium text-[var(--fg-ink)]">
                  {selectedInspection.fuel_level || "-"}
                </span>
              </div>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
              {INSPECTION_POINTS.map((pt) => {
                const cond = (selectedInspection[pt.key] || "GOOD") as InspectionCondition;
                const label =
                  cond === "GOOD"
                    ? "Baik"
                    : cond === "ATTENTION_NEEDED"
                      ? "Perlu perhatian"
                      : "Perlu ganti";
                const tone =
                  cond === "GOOD"
                    ? "text-[var(--fg-muted)]"
                    : cond === "ATTENTION_NEEDED"
                      ? "font-medium text-[var(--status-warn-fg)]"
                      : "font-medium text-[var(--accent-brake)]";
                return (
                  <div
                    key={pt.key}
                    className="grid grid-cols-12 items-center gap-4 px-1 py-2.5 text-sm"
                  >
                    <span
                      className={`col-span-7 ${
                        cond === "GOOD"
                          ? "text-[var(--fg-ink)]"
                          : "font-medium text-[var(--fg-ink)]"
                      }`}
                    >
                      {pt.label}
                    </span>
                    <span className={`col-span-5 text-xs ${tone}`}>{label}</span>
                  </div>
                );
              })}
            </div>

            {(selectedInspection.body_scratches_notes || selectedInspection.inspection_notes) && (
              <div className="grid gap-4 sm:grid-cols-2">
                {selectedInspection.body_scratches_notes && (
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                    <p className="font-medium text-[var(--fg-muted)]">Catatan bodi & lecet awal</p>
                    <p className="mt-1 leading-relaxed text-[var(--fg-ink)]">
                      {selectedInspection.body_scratches_notes}
                    </p>
                  </div>
                )}
                {selectedInspection.inspection_notes && (
                  <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                    <p className="font-medium text-[var(--fg-muted)]">
                      Rekomendasi untuk mekanik
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--fg-ink)]">
                      {selectedInspection.inspection_notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </ModalFrame>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export function AdvisorInspectionClient({
  view = "form",
}: {
  view?: "form" | "history";
}) {
  return (
    <AdvisorGuard>
      {(session) => <AdvisorInspectionInner session={session} view={view} />}
    </AdvisorGuard>
  );
}
