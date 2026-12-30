"use client";

import { useCallback, useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Printer } from "lucide-react";
import { AdvisorGuard } from "@/components/AdvisorGuard";
import { LicensePlate } from "@/components/LicensePlate";
import { ModalFrame } from "@/components/ModalFrame";
import { PrintSheetModal } from "@/components/PrintSheetModal";
import { ToastMessage, ToastStack } from "@/components/Toast";
import {
  formatDurationId,
  getBookingStatusLabel,
  isBookingActionable,
} from "@/lib/booking-schedule";
import { resolveSopServiceIdsForPackages } from "@/lib/service-sop";
import {
  formatDateId,
  formatDateTimeWib,
  formatNumberId,
  formatRupiah,
  formatWhatsAppUrl,
  ServiceCatalogItem,
  ServicePackageItem,
  StaffSession,
  WORK_ORDER_STATUS_LABEL,
  WorkOrderStatus,
} from "@/lib/types";

interface AdvisorQueueData {
  serverToday: string;
  workOrders: Array<{
    id: string;
    spk_number: string;
    assigned_pit: string;
    mechanic_id: string | null;
    status: WorkOrderStatus;
    complaint_notes: string | null;
    initial_estimate_idr: number;
    final_total_idr: number;
    created_at: string;
    motorcycles: {
      id: string;
      plate_number: string;
      brand: string;
      model_name: string;
      current_odometer: number;
    } | null;
    customers: { full_name: string; phone_number: string } | null;
    mechanic: { id: string; full_name: string; assigned_pit: string | null } | null;
    service_packages: { package_name: string; base_price: number } | null;
    work_order_services: Array<{
      id: string;
      service_fee: number;
      service_catalog: { service_name: string } | null;
    }>;
  }>;
  bookings: Array<{
    id: string;
    booking_code: string;
    scheduled_date: string;
    scheduled_time: string;
    status: string;
    total_duration_minutes?: number | null;
    estimated_total_idr?: number | null;
    selected_package_ids?: string[] | null;
    selected_package_names?: string[];
    cancel_reason?: string | null;
    no_show_count?: number;
    complaint_notes: string | null;
    service_package_id: string | null;
    customers: { id: string; full_name: string; phone_number: string } | null;
    motorcycles: {
      id: string;
      plate_number: string;
      brand: string;
      model_name: string;
      current_odometer: number;
    } | null;
    service_packages: {
      id: string;
      package_name: string;
      base_price: number;
      estimated_duration_minutes?: number;
    } | null;
  }>;
  mechanics: Array<{
    id: string;
    full_name: string;
    assigned_pit: string | null;
    activeCount: number;
    currentPlate: string | null;
  }>;
  packages: ServicePackageItem[];
  serviceCatalog: ServiceCatalogItem[];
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
    motorcycle_id: string;
    odometer_in: number;
    created_at: string;
    motorcycles: { plate_number: string; brand: string; model_name: string } | null;
  }>;
}

function statusDotColor(status: WorkOrderStatus): string {
  if (status === "READY_FOR_PICKUP" || status === "COMPLETED") return "bg-[var(--status-ready-fg)]";
  if (status === "IN_PROGRESS" || status === "TESTING") return "bg-[var(--accent-brake)]";
  return "bg-[var(--fg-muted)]";
}

function AdvisorQueueInner({
  session,
  view,
}: {
  session: StaffSession;
  view: "booking" | "spk";
}) {
  const [data, setData] = useState<AdvisorQueueData | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [printOrder, setPrintOrder] = useState<AdvisorQueueData["workOrders"][number] | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);
  const [bookingBusyId, setBookingBusyId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [selectedMotoId, setSelectedMotoId] = useState("");
  const [selectedMechanicId, setSelectedMechanicId] = useState("");
  const [selectedPackageId, setSelectedPackageId] = useState("");
  const [selectedInspectionId, setSelectedInspectionId] = useState("");
  const [selectedBookingId, setSelectedBookingId] = useState("");
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [complaintNotes, setComplaintNotes] = useState("");

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4500);
  }, []);

  const loadQueue = useCallback(async () => {
    try {
      const res = await fetch("/api/advisor/queue");
      if (res.ok) setData((await res.json()) as AdvisorQueueData);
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
      if (document.hidden || createOpen || printOrder) return;
      void loadQueue();
    }, 8000);
    return () => clearInterval(timer);
  }, [createOpen, printOrder, loadQueue]);

  function openNewSpkModal(prefill?: {
    motorcycleId?: string;
    packageId?: string | null;
    packageIds?: string[] | null;
    bookingId?: string;
    complaint?: string | null;
  }) {
    const firstMoto = prefill?.motorcycleId || data?.motorcycles[0]?.id || "";
    const leastBusyMech = [...(data?.mechanics ?? [])].sort(
      (a, b) => a.activeCount - b.activeCount
    )[0];
    const primaryPkgId =
      prefill?.packageId || prefill?.packageIds?.[0] || data?.packages[0]?.id || "";
    const allPkgIds =
      prefill?.packageIds && prefill.packageIds.length > 0
        ? prefill.packageIds
        : primaryPkgId
          ? [primaryPkgId]
          : [];
    setSelectedMotoId(firstMoto);
    setSelectedMechanicId(leastBusyMech?.id || "");
    setSelectedPackageId(primaryPkgId);
    setSelectedBookingId(prefill?.bookingId || "");
    setComplaintNotes(prefill?.complaint || "");
    const matchingInsp = data?.inspections.find((i) => i.motorcycle_id === firstMoto);
    setSelectedInspectionId(matchingInsp?.id || "");
    setSelectedServiceIds(
      resolveSopServiceIdsForPackages(
        allPkgIds,
        data?.packages ?? [],
        data?.serviceCatalog ?? []
      )
    );
    setCreateOpen(true);
  }

  async function handleIssueSpk(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/advisor/work-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          motorcycleId: selectedMotoId,
          advisorId: session.id,
          advisorName: session.fullName,
          mechanicId: selectedMechanicId,
          packageId: selectedPackageId || null,
          inspectionId: selectedInspectionId || null,
          bookingId: selectedBookingId || null,
          serviceIds: selectedServiceIds,
          complaintNotes,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menerbitkan SPK.");
        return;
      }
      pushToast("success", `SPK ${json.spkNumber} diterbitkan ke pit mekanik.`);
      setCreateOpen(false);
      await loadQueue();
    } catch {
      pushToast("error", "Gangguan koneksi saat menerbitkan SPK.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReassignPit(workOrderId: string, mechanicId: string) {
    try {
      const res = await fetch(`/api/advisor/work-orders/${workOrderId}/assign`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mechanicId,
          advisorName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal mengalihkan pit.");
        return;
      }
      pushToast("success", "Penugasan pit mekanik diperbarui.");
      await loadQueue();
    } catch {
      pushToast("error", "Gagal menghubungi server.");
    }
  }

  async function handleBookingStatus(
    bookingId: string,
    action: "REQUEST_CONFIRMATION" | "MARK_NO_SHOW" | "CANCEL"
  ) {
    setBookingBusyId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          actorRole: "Service Advisor",
          actorName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal memperbarui status booking.");
        return;
      }
      pushToast("success", json.message || "Status booking diperbarui.");
      await loadQueue();
    } catch {
      pushToast("error", "Gagal menghubungi server.");
    } finally {
      setBookingBusyId(null);
    }
  }

  function toggleServiceSelection(id: string) {
    setSelectedServiceIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Band */}
      <div className="flex flex-col gap-4 border border-[var(--border-hairline)] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[var(--fg-muted)]">
            {data?.serverToday ? formatDateId(data.serverToday) : "Operasional hari ini"} ·{" "}
            {session.fullName}
          </p>
          <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
            {view === "booking" ? "Booking online" : "Antrean SPK aktif"}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => openNewSpkModal()}
            className="bg-[var(--accent-brake)] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)]"
          >
            Terbitkan SPK baru
          </button>
        </div>
      </div>

      {/* 3-Column Ruled Pit Workload Strip */}
      <div className="grid divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-white md:grid-cols-3 md:divide-x md:divide-y-0">
        {(data?.mechanics ?? []).map((mech) => (
          <div key={mech.id} className="p-5">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[var(--fg-muted)]">
                {mech.assigned_pit || "Pit"}
              </span>
              <span
                className={
                  mech.activeCount === 0
                    ? "font-medium text-[var(--status-ready-fg)]"
                    : "text-[var(--fg-sec)]"
                }
              >
                {mech.activeCount} unit aktif
              </span>
            </div>
            <p className="mt-2 text-base font-medium text-[var(--fg-ink)]">{mech.full_name}</p>
            <p className="mt-1 text-xs text-[var(--fg-sec)]">
              {mech.currentPlate
                ? `Di lift: ${mech.currentPlate}`
                : mech.activeCount > 0
                  ? `${mech.activeCount} unit antre di pit (menunggu naik lift)`
                  : "Lift pit siap menerima unit berikutnya"}
            </p>
          </div>
        ))}
      </div>

      {/* Main Focused Ledger */}
      <div className="border border-[var(--border-hairline)] bg-white">
        <div className="flex items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] px-6 py-4">
          <h2 className="text-base font-medium text-[var(--fg-ink)]">
            {view === "booking"
              ? `Booking aktif menunggu kedatangan (${(data?.bookings ?? []).filter((b) => isBookingActionable(b.status)).length})`
              : `Daftar SPK berjalan & selesai hari ini (${data?.workOrders.length ?? 0})`}
          </h2>
          <span className="text-xs text-[var(--fg-muted)]">
            {view === "booking"
              ? "Verifikasi kehadiran atau langsung terbitkan SPK"
              : "Alihkan pit mekanik atau cetak lembar SPK ber-QR"}
          </span>
        </div>

        <div className="divide-y divide-[var(--border-hairline)]">
          {view === "spk" ? (
            !data || data.workOrders.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                Belum ada SPK aktif hari ini.
              </p>
            ) : (
              data.workOrders.map((wo) => (
                <div
                  key={wo.id}
                  className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    {wo.motorcycles?.plate_number && (
                      <LicensePlate plate={wo.motorcycles.plate_number} size="sm" />
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                        <span className="font-medium text-[var(--fg-ink)]">{wo.spk_number}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1.5 text-[var(--fg-ink)]">
                          <span className={`h-2 w-2 ${statusDotColor(wo.status)}`} />
                          {WORK_ORDER_STATUS_LABEL[wo.status]}
                        </span>
                        <span>·</span>
                        <span>{formatDateTimeWib(wo.created_at)}</span>
                      </div>
                      <p className="mt-1 text-base font-medium text-[var(--fg-ink)]">
                        {wo.motorcycles?.brand} {wo.motorcycles?.model_name} ·{" "}
                        {wo.customers?.full_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                        {wo.service_packages?.package_name || "Servis Berkala"} · Estimasi{" "}
                        <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                          {formatRupiah(wo.final_total_idr || wo.initial_estimate_idr)}
                        </span>
                      </p>
                      {wo.complaint_notes && (
                        <p className="mt-1 text-xs text-[var(--fg-muted)]">
                          Keluhan: {wo.complaint_notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {["QUEUED", "IN_PROGRESS"].includes(wo.status) && (
                      <select
                        value={wo.mechanic_id || ""}
                        onChange={(e) => handleReassignPit(wo.id, e.target.value)}
                        aria-label="Penugasan pit mekanik"
                        className="border border-[var(--border-strong)] bg-white px-3 py-2 text-xs font-medium text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
                      >
                        {data.mechanics.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.assigned_pit} · {m.full_name} ({m.activeCount})
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      onClick={() => setPrintOrder(wo)}
                      className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)]"
                    >
                      <Printer className="h-3.5 w-3.5 text-[var(--fg-sec)]" strokeWidth={1.5} />
                      Cetak SPK
                    </button>
                  </div>
                </div>
              ))
            )
          ) : !data || data.bookings.length === 0 ? (
            <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
              Tidak ada booking baru menunggu kedatangan.
            </p>
          ) : (
            (() => {
              const activeBookingsList = data.bookings.filter((b) => isBookingActionable(b.status));
              const pastBookingsList = data.bookings.filter((b) => !isBookingActionable(b.status));

              const renderBookingRow = (bk: AdvisorQueueData["bookings"][number]) => {
                const actionable = isBookingActionable(bk.status);
                const pkgText =
                  bk.selected_package_names && bk.selected_package_names.length > 0
                    ? bk.selected_package_names.join(" + ")
                    : bk.service_packages?.package_name || "Servis Berkala";
                const durationMins =
                  Number(bk.total_duration_minutes) ||
                  Number(bk.service_packages?.estimated_duration_minutes) ||
                  45;
                const statusTone =
                  bk.status === "CONFIRMED"
                    ? "text-[var(--status-ready-fg)]"
                    : bk.status === "AWAITING_CONFIRMATION"
                      ? "text-[var(--status-warn-fg)]"
                      : bk.status === "NO_SHOW"
                        ? "text-[var(--accent-brake)]"
                        : "text-[var(--fg-muted)]";
                const cleanedComplaint = bk.complaint_notes
                  ? bk.complaint_notes.replace(/^\[Multi-paket:[^\]]*\]\s*/i, "").trim()
                  : "";
                const waReminderUrl = formatWhatsAppUrl(
                  bk.customers?.phone_number || "080000000201",
                  `Halo ${bk.customers?.full_name || "Pelanggan"}, pengingat dari BengkelPro untuk jadwal booking ${bk.booking_code} (${bk.motorcycles?.plate_number || ""}) pada ${formatDateId(bk.scheduled_date)} pukul ${bk.scheduled_time}. Mohon konfirmasi kehadiran melalui Portal Pelanggan agar slot pit tetap aman.`
                );

                return (
                  <div
                    key={bk.id}
                    className={`flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between ${
                      actionable ? "" : "bg-[var(--bg-canvas)]/50"
                    }`}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      {bk.motorcycles?.plate_number && (
                        <LicensePlate plate={bk.motorcycles.plate_number} size="sm" />
                      )}
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                          <span className="font-medium text-[var(--fg-ink)]">{bk.booking_code}</span>
                          <span>·</span>
                          <span>
                            {formatDateId(bk.scheduled_date)}, {bk.scheduled_time}
                            {String(bk.scheduled_time).includes("WIB") ? "" : " WIB"}
                          </span>
                          <span>·</span>
                          <span className={`font-medium ${statusTone}`}>
                            {getBookingStatusLabel(bk.status)}
                          </span>
                        </div>
                        <p className="mt-1 text-base font-medium text-[var(--fg-ink)]">
                          {bk.motorcycles?.brand} {bk.motorcycles?.model_name} ·{" "}
                          {bk.customers?.full_name}
                        </p>
                        <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                          {pkgText} · {formatDurationId(durationMins)}
                          {cleanedComplaint ? ` · ${cleanedComplaint}` : ""}
                        </p>
                        {bk.cancel_reason && (
                          <p className="mt-1 text-xs text-[var(--fg-muted)]">
                            Catatan: {bk.cancel_reason}
                          </p>
                        )}
                        {(bk.no_show_count ?? 0) > 0 && actionable && (
                          <p className="mt-1 text-xs font-medium text-[var(--status-warn-fg)]">
                            Riwayat tidak hadir sebelumnya: {bk.no_show_count}x (disarankan
                            konfirmasi ulang)
                          </p>
                        )}
                      </div>
                    </div>

                    {actionable && (
                      <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-nowrap">
                        {bk.status === "BOOKED" && (
                          <button
                            type="button"
                            disabled={bookingBusyId === bk.id}
                            onClick={() => handleBookingStatus(bk.id, "REQUEST_CONFIRMATION")}
                            className="whitespace-nowrap border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)] disabled:opacity-50"
                          >
                            Minta konfirmasi
                          </button>
                        )}
                        {bk.status === "AWAITING_CONFIRMATION" && (
                          <a
                            href={waReminderUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="whitespace-nowrap border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)]"
                          >
                            Ingatkan via WA
                          </a>
                        )}
                        <button
                          type="button"
                          disabled={bookingBusyId === bk.id}
                          onClick={() => handleBookingStatus(bk.id, "MARK_NO_SHOW")}
                          className="whitespace-nowrap border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--accent-brake)] transition-colors hover:bg-[var(--alert-brake-bg)] disabled:opacity-50"
                        >
                          Tidak hadir
                        </button>
                        <button
                          type="button"
                          disabled={bookingBusyId === bk.id}
                          onClick={() =>
                            openNewSpkModal({
                              motorcycleId: bk.motorcycles?.id,
                              packageId: bk.service_package_id,
                              packageIds: Array.isArray(bk.selected_package_ids)
                                ? bk.selected_package_ids
                                : null,
                              bookingId: bk.id,
                              complaint: cleanedComplaint || bk.complaint_notes,
                            })
                          }
                          className="shrink-0 whitespace-nowrap border border-[var(--fg-ink)] bg-[var(--fg-ink)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-50"
                        >
                          Terbitkan SPK
                        </button>
                      </div>
                    )}
                  </div>
                );
              };

              return (
                <>
                  {activeBookingsList.length === 0 ? (
                    <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                      Tidak ada booking aktif menunggu kedatangan.
                    </p>
                  ) : (
                    activeBookingsList.map(renderBookingRow)
                  )}

                  {pastBookingsList.length > 0 && (
                    <>
                      <div className="bg-[var(--bg-raised)] px-6 py-2.5 text-xs font-medium text-[var(--fg-sec)]">
                        Riwayat tidak hadir / dibatalkan ({pastBookingsList.length})
                      </div>
                      {pastBookingsList.map(renderBookingRow)}
                    </>
                  )}
                </>
              );
            })()
          )}
        </div>
      </div>

      {/* Create SPK Modal */}
      <ModalFrame
        open={createOpen}
        title="Terbitkan Surat Perintah Kerja"
        subtitle="Pilih motor, paket jasa, dan pit mekanik yang tersedia"
        maxWidthClass="max-w-2xl"
        onClose={() => setCreateOpen(false)}
      >
        <form onSubmit={handleIssueSpk} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">Pilih kendaraan</label>
              <select
                required
                value={selectedMotoId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedMotoId(id);
                  const insp = data?.inspections.find((i) => i.motorcycle_id === id);
                  setSelectedInspectionId(insp?.id || "");
                }}
                className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              >
                {(data?.motorcycles ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.plate_number} · {m.brand} {m.model_name} ({m.customers?.full_name})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Tugaskan ke pit mekanik
              </label>
              <select
                required
                value={selectedMechanicId}
                onChange={(e) => setSelectedMechanicId(e.target.value)}
                className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              >
                {(data?.mechanics ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.assigned_pit} · {m.full_name} (beban {m.activeCount})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Paket servis utama
              </label>
              <select
                value={selectedPackageId}
                onChange={(e) => {
                  const nextPkgId = e.target.value;
                  setSelectedPackageId(nextPkgId);
                  setSelectedServiceIds(
                    resolveSopServiceIdsForPackages(
                      nextPkgId ? [nextPkgId] : [],
                      data?.packages ?? [],
                      data?.serviceCatalog ?? []
                    )
                  );
                }}
                className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              >
                {(data?.packages ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.package_name} ({formatRupiah(p.base_price)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Tautkan inspeksi 9 titik (opsional)
              </label>
              <select
                value={selectedInspectionId}
                onChange={(e) => setSelectedInspectionId(e.target.value)}
                className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              >
                <option value="">Tanpa tautan inspeksi</option>
                {(data?.inspections ?? []).map((insp) => (
                  <option key={insp.id} value={insp.id}>
                    {insp.motorcycles?.plate_number} · {formatNumberId(insp.odometer_in)} km (
                    {formatDateId(insp.created_at)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Item checklist SOP untuk mekanik pit
            </label>
            <div className="grid max-h-40 gap-2 overflow-y-auto border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 sm:grid-cols-2">
              {(data?.serviceCatalog ?? []).map((srv) => (
                <label
                  key={srv.id}
                  className="flex cursor-pointer items-center gap-2 border border-[var(--border-hairline)] bg-white px-3 py-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedServiceIds.includes(srv.id)}
                    onChange={() => toggleServiceSelection(srv.id)}
                    className="h-4 w-4 accent-[#171717]"
                  />
                  <span className="flex-1 text-[var(--fg-ink)]">{srv.service_name}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Keluhan pelanggan & instruksi khusus
            </label>
            <textarea
              rows={3}
              value={complaintNotes}
              onChange={(e) => setComplaintNotes(e.target.value)}
              placeholder="Tuliskan keluhan utama agar mekanik pit fokus pada area tersebut."
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[var(--fg-ink)] px-5 py-2.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60"
            >
              {submitting ? "Menerbitkan SPK..." : "Terbitkan SPK & kirim ke pit"}
            </button>
          </div>
        </form>
      </ModalFrame>

      {/* Print QR SPK Modal */}
      <PrintSheetModal
        open={Boolean(printOrder)}
        title="Pratinjau lembar SPK pit mekanik"
        subtitle="Siap cetak untuk digantung pada kendaraan di area pit"
        onClose={() => setPrintOrder(null)}
      >
        {printOrder && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--fg-ink)] pb-4">
              <div>
                <p className="text-xs text-[var(--fg-muted)]">
                  BengkelPro Ops · Surat Perintah Kerja
                </p>
                <h3 className="mt-1 text-2xl font-medium text-[var(--fg-ink)]">
                  {printOrder.spk_number}
                </h3>
                <p className="mt-1 text-xs text-[var(--fg-sec)]">
                  Diterbitkan: {formatDateTimeWib(printOrder.created_at)} · Advisor:{" "}
                  {session.fullName}
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-white p-2">
                <QRCodeSVG
                  value={`BENGKELPRO:${printOrder.spk_number}:${printOrder.motorcycles?.plate_number || ""}`}
                  size={84}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
              <div>
                <span className="block text-[var(--fg-muted)]">Kendaraan & pemilik</span>
                <p className="mt-0.5 text-sm font-medium text-[var(--fg-ink)]">
                  {printOrder.motorcycles?.plate_number} · {printOrder.motorcycles?.brand}{" "}
                  {printOrder.motorcycles?.model_name}
                </p>
                <p className="mt-0.5 text-[var(--fg-sec)]">
                  Pemilik: {printOrder.customers?.full_name} · Odometer:{" "}
                  {formatNumberId(printOrder.motorcycles?.current_odometer)} km
                </p>
              </div>
              <div>
                <span className="block text-[var(--fg-muted)]">Pit & mekanik</span>
                <p className="mt-0.5 text-sm font-medium text-[var(--fg-ink)]">
                  {printOrder.assigned_pit} ({printOrder.mechanic?.full_name || "-"})
                </p>
                <p className="mt-0.5 text-[var(--fg-sec)]">
                  Status: {WORK_ORDER_STATUS_LABEL[printOrder.status]}
                </p>
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-[var(--fg-ink)]">
                {printOrder.service_packages?.package_name || "Servis Berkala"} (Estimasi{" "}
                {formatRupiah(printOrder.initial_estimate_idr)})
              </p>
              {printOrder.complaint_notes && (
                <p className="mt-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--fg-sec)]">
                  Keluhan pelanggan: {printOrder.complaint_notes}
                </p>
              )}

              <div className="mt-3 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {printOrder.work_order_services.map((s) => (
                  <div key={s.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-2.5">
                      <span className="inline-block h-3 w-3 shrink-0 border border-[var(--fg-ink)]" />
                      <span>{s.service_catalog?.service_name}</span>
                    </span>
                    <span className="tabular-nums font-medium">{formatRupiah(s.service_fee)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-[var(--border-hairline)] pt-6 text-center text-xs text-[var(--fg-muted)]">
              <div>
                <p>Service Advisor</p>
                <div className="mt-10 border-t border-[var(--border-strong)] pt-1 font-medium text-[var(--fg-ink)]">
                  {session.fullName}
                </div>
              </div>
              <div>
                <p>Mekanik Pit</p>
                <div className="mt-10 border-t border-[var(--border-strong)] pt-1 font-medium text-[var(--fg-ink)]">
                  {printOrder.mechanic?.full_name || "..................."}
                </div>
              </div>
              <div>
                <p>Persetujuan Pelanggan</p>
                <div className="mt-10 border-t border-[var(--border-strong)] pt-1 font-medium text-[var(--fg-ink)]">
                  {printOrder.customers?.full_name || "..................."}
                </div>
              </div>
            </div>
          </div>
        )}
      </PrintSheetModal>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export function AdvisorQueueClient({ view = "booking" }: { view?: "booking" | "spk" }) {
  return (
    <AdvisorGuard>{(session) => <AdvisorQueueInner session={session} view={view} />}</AdvisorGuard>
  );
}
