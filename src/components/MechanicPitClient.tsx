"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, Check, CheckCircle2, Wrench } from "lucide-react";
import { PortalSidebarShell } from "@/components/PortalSidebarShell";
import { LicensePlate } from "@/components/LicensePlate";
import { clearStaffSession, StaffGate } from "@/components/StaffGate";
import { ModalFrame } from "@/components/ModalFrame";
import { ToastMessage, ToastStack } from "@/components/Toast";
import {
  formatDateTimeWib,
  formatNumberId,
  formatRackLabel,
  formatRupiah,
  INSPECTION_CONDITION_LABEL,
  INSPECTION_POINTS,
  InspectionCondition,
  PART_STATUS_LABEL,
  PartRequestStatus,
  SparePartItem,
  StaffSession,
  WORK_ORDER_STATUS_LABEL,
  WorkOrderStatus,
} from "@/lib/types";

interface MechanicTask {
  id: string;
  spk_number: string;
  assigned_pit: string;
  status: WorkOrderStatus;
  complaint_notes: string | null;
  mechanic_notes: string | null;
  next_service_km_target: number | null;
  created_at: string;
  started_at: string | null;
  completed_at?: string | null;
  motorcycles: {
    id: string;
    plate_number: string;
    brand: string;
    model_name: string;
    current_odometer: number;
  } | null;
  customers: { full_name: string; phone_number: string } | null;
  service_packages: { package_name: string; estimated_duration_minutes: number } | null;
  physical_inspections: Record<string, unknown> | null;
  work_order_services: Array<{
    id: string;
    service_fee: number;
    is_completed: boolean;
    service_catalog: { service_name: string; duration_minutes: number } | null;
  }>;
  work_order_parts: Array<{
    id: string;
    quantity: number;
    unit_price: number;
    status: PartRequestStatus;
    worn_photo_url: string | null;
    reason_notes: string | null;
    spare_parts: {
      sku: string;
      part_name: string;
      rack_location: string;
      unit: string;
    } | null;
  }>;
}

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca berkas gambar"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format gambar tidak didukung"));
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas tidak tersedia"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function partStatusTextColor(status: PartRequestStatus): string {
  if (status === "ISSUED") return "text-[var(--status-ready-fg)]";
  if (status === "PENDING_APPROVAL") return "text-[var(--accent-brake)]";
  if (status === "REQUESTED" || status === "APPROVED") return "text-[var(--status-warn-fg)]";
  return "text-[var(--fg-muted)]";
}

function MechanicPitInner({
  session,
  viewMode,
  onLogout,
}: {
  session: StaffSession;
  viewMode: "aktif" | "selesai";
  onLogout: () => void;
}) {
  const [tasks, setTasks] = useState<MechanicTask[]>([]);
  const [spareParts, setSpareParts] = useState<SparePartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [kmDraft, setKmDraft] = useState<Record<string, string>>({});

  const [partModalTask, setPartModalTask] = useState<MechanicTask | null>(null);
  const [detailTask, setDetailTask] = useState<MechanicTask | null>(null);
  const [selectedPartId, setSelectedPartId] = useState("");
  const [partQty, setPartQty] = useState("1");
  const [reasonNotes, setReasonNotes] = useState("");
  const [wornPhotoUrl, setWornPhotoUrl] = useState("");
  const [compressing, setCompressing] = useState(false);
  const [requestBusy, setRequestBusy] = useState(false);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);

  const loadTasks = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        const res = await fetch(
          `/api/mechanic/tasks?mechanicId=${encodeURIComponent(session.id)}`
        );
        if (res.ok) {
          const json = await res.json();
          const list: MechanicTask[] = json.tasks ?? [];
          setTasks(list);
          setSpareParts(json.spareParts ?? []);
          setNotesDraft((prev) => {
            const next = { ...prev };
            for (const t of list) {
              if (next[t.id] === undefined) next[t.id] = t.mechanic_notes || "";
            }
            return next;
          });
          setKmDraft((prev) => {
            const next = { ...prev };
            for (const t of list) {
              if (next[t.id] === undefined) {
                next[t.id] = String(
                  t.next_service_km_target || (t.motorcycles?.current_odometer || 0) + 2500
                );
              }
            }
            return next;
          });
        }
      } catch {
        // silent
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [session.id]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadTasks(false);
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadTasks]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden || partModalTask) return;
      void loadTasks(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [partModalTask, loadTasks]);

  async function handleStartWorkOrder(taskId: string) {
    setBusyId(taskId);
    try {
      const res = await fetch(`/api/mechanic/work-orders/${taskId}/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mechanicName: session.fullName }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal memulai pengerjaan.");
        return;
      }
      pushToast("success", "Pengerjaan pit dimulai.");
      await loadTasks(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleChecklist(
    taskId: string,
    workOrderServiceId: string,
    nextVal: boolean
  ) {
    setTasks((prev) =>
      prev.map((t) =>
        t.id !== taskId
          ? t
          : {
              ...t,
              work_order_services: t.work_order_services.map((s) =>
                s.id === workOrderServiceId ? { ...s, is_completed: nextVal } : s
              ),
            }
      )
    );
    await fetch(`/api/mechanic/work-orders/${taskId}/checklist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workOrderServiceId, isCompleted: nextVal }),
    });
  }

  async function handleCompleteStage(
    task: MechanicTask,
    targetStage: "TESTING" | "READY_FOR_PICKUP"
  ) {
    setBusyId(task.id);
    try {
      const res = await fetch(`/api/mechanic/work-orders/${task.id}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetStage,
          mechanicName: session.fullName,
          mechanicNotes: notesDraft[task.id] ?? task.mechanic_notes ?? "",
          nextServiceKmTarget: Number(kmDraft[task.id]) || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Belum dapat menutup pengerjaan.");
        return;
      }
      pushToast(
        "success",
        targetStage === "TESTING"
          ? `${task.spk_number} masuk tahap uji jalan & cuci.`
          : `${task.spk_number} selesai dikerjakan dan diteruskan ke kasir.`
      );
      await loadTasks(true);
    } catch {
      pushToast("error", "Gangguan koneksi ke server.");
    } finally {
      setBusyId(null);
    }
  }

  function openPartRequestModal(task: MechanicTask) {
    setPartModalTask(task);
    setSelectedPartId(spareParts[0]?.id || "");
    setPartQty("1");
    setReasonNotes("");
    setWornPhotoUrl("");
  }

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setCompressing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setWornPhotoUrl(dataUrl);
      pushToast("success", "Foto komponen aus berhasil dikompresi.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Gagal memproses foto.");
    } finally {
      setCompressing(false);
    }
  }

  async function handleSubmitPartRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!partModalTask || !selectedPartId) return;
    setRequestBusy(true);
    try {
      const res = await fetch("/api/mechanic/parts-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderId: partModalTask.id,
          sparePartId: selectedPartId,
          quantity: Number(partQty) || 1,
          reasonNotes,
          wornPhotoUrl: wornPhotoUrl || null,
          requestedBy: session.id,
          mechanicName: session.fullName,
          requireApproval: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal mengajukan suku cadang.");
        return;
      }
      pushToast("success", "Permintaan suku cadang terkirim ke Portal Pelanggan.");
      setPartModalTask(null);
      await loadTasks(true);
    } catch {
      pushToast("error", "Gagal menghubungi server.");
    } finally {
      setRequestBusy(false);
    }
  }

  const activeTasks = tasks.filter((t) =>
    ["QUEUED", "IN_PROGRESS", "TESTING"].includes(t.status)
  );
  const finishedToday = tasks.filter((t) =>
    ["READY_FOR_PICKUP", "COMPLETED"].includes(t.status)
  );

  return (
    <PortalSidebarShell
      roleLabel="Mekanik Pit"
      divisionLabel={session.assignedPit || "Pit Kerja"}
      userName={session.fullName}
      avatarSrc="/images/login-mechanic.jpg"
      items={[
        {
          id: "aktif",
          group: "Stasiun Pit",
          label: "Tugas Pit Aktif",
          href: "/mekanik",
          icon: <Wrench className="h-4 w-4" />,
          count: activeTasks.length,
        },
        {
          id: "selesai",
          group: "Stasiun Pit",
          label: "Selesai Hari Ini",
          href: "/mekanik/selesai",
          icon: <CheckCircle2 className="h-4 w-4" />,
          count: finishedToday.length,
        },
      ]}
      onLogout={onLogout}
    >
      <div className="space-y-6">
        {/* Header Band */}
        <div className="flex flex-col gap-3 border border-[var(--border-hairline)] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-[var(--fg-muted)]">
              Stasiun kerja {session.assignedPit || "Pit"} · {session.fullName}
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
              {viewMode === "aktif" ? "Antrean pengerjaan pit" : "Unit selesai hari ini"}
            </h1>
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <span className="block text-xs text-[var(--fg-muted)]">Unit aktif</span>
              <span className="tabular-nums text-xl font-medium text-[var(--fg-ink)]">
                {activeTasks.length}
              </span>
            </div>
            <div className="border-l border-[var(--border-hairline)] pl-6">
              <span className="block text-xs text-[var(--fg-muted)]">Selesai hari ini</span>
              <span className="tabular-nums text-xl font-medium text-[var(--status-ready-fg)]">
                {finishedToday.length}
              </span>
            </div>
          </div>
        </div>

        {loading && tasks.length === 0 ? (
          <div className="border border-[var(--border-hairline)] bg-white p-8 text-center text-sm text-[var(--fg-muted)]">
            Memuat antrean kerja pit Anda...
          </div>
        ) : viewMode === "aktif" ? (
          activeTasks.length === 0 ? (
            <div className="border border-[var(--border-hairline)] bg-white p-10 text-center">
              <h2 className="text-base font-medium text-[var(--fg-ink)]">
                Seluruh tugas di {session.assignedPit} selesai
              </h2>
              <p className="mt-1 text-sm text-[var(--fg-sec)]">
                Lift pit saat ini kosong. Tugas baru dari Service Advisor akan muncul otomatis.
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {activeTasks.map((task) => {
                const warningPoints = task.physical_inspections
                  ? INSPECTION_POINTS.filter(
                      (pt) =>
                        task.physical_inspections?.[pt.key] &&
                        task.physical_inspections[pt.key] !== "GOOD"
                    )
                  : [];
                const sortedServices = [...task.work_order_services].sort((a, b) =>
                  a.id.localeCompare(b.id)
                );
                const completedSop = sortedServices.filter((s) => s.is_completed).length;
                const totalSop = sortedServices.length;
                const sopPct = totalSop > 0 ? Math.round((completedSop / totalSop) * 100) : 100;
                const allSopDone = totalSop === 0 || completedSop === totalSop;
                const hasUnissuedParts = task.work_order_parts.some((p) =>
                  ["REQUESTED", "PENDING_APPROVAL", "APPROVED"].includes(p.status)
                );
                const cannotProceedStage = busyId === task.id || hasUnissuedParts;
                const cannotFinishService = cannotProceedStage || !allSopDone;

                return (
                  <div
                    key={task.id}
                    className="border border-[var(--border-hairline)] bg-white"
                  >
                    {/* Task Header */}
                    <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        {task.motorcycles?.plate_number && (
                          <LicensePlate plate={task.motorcycles.plate_number} size="sm" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                            <span className="font-medium text-[var(--fg-ink)]">
                              {task.spk_number}
                            </span>
                            <span>·</span>
                            <span className="font-medium text-[var(--accent-brake)]">
                              {WORK_ORDER_STATUS_LABEL[task.status]}
                            </span>
                            <span>·</span>
                            <span>{formatDateTimeWib(task.created_at)}</span>
                          </div>
                          <h2 className="mt-1 text-lg font-medium text-[var(--fg-ink)]">
                            {task.motorcycles?.brand} {task.motorcycles?.model_name} (
                            {formatNumberId(task.motorcycles?.current_odometer)} km)
                          </h2>
                          <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                            {task.service_packages?.package_name || "Servis Berkala"} · Pemilik:{" "}
                            {task.customers?.full_name}
                          </p>
                        </div>
                      </div>

                      {task.status === "QUEUED" && (
                        <button
                          type="button"
                          disabled={busyId === task.id}
                          onClick={() => handleStartWorkOrder(task.id)}
                          className="min-h-[44px] shrink-0 bg-[var(--accent-brake)] px-5 py-3 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60"
                        >
                          Mulai servis di pit
                        </button>
                      )}
                    </div>

                    <div className="space-y-5 p-5 sm:p-6">
                      {(task.complaint_notes || warningPoints.length > 0) && (
                        <div className="grid gap-3 md:grid-cols-2">
                          {task.complaint_notes && (
                            <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--fg-sec)]">
                              <span className="block font-medium text-[var(--fg-ink)]">
                                Keluhan pelanggan
                              </span>
                              <p className="mt-1 leading-relaxed">{task.complaint_notes}</p>
                            </div>
                          )}
                          {warningPoints.length > 0 && (
                            <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 py-3 text-xs text-[var(--fg-sec)]">
                              <span className="block font-medium text-[var(--accent-brake)]">
                                Temuan inspeksi 9 titik
                              </span>
                              <p className="mt-1 leading-relaxed">
                                {warningPoints
                                  .map(
                                    (pt) =>
                                      `${pt.label} (${INSPECTION_CONDITION_LABEL[task.physical_inspections?.[pt.key] as InspectionCondition]})`
                                  )
                                  .join(", ")}
                              </p>
                            </div>
                          )}
                        </div>
                      )}

                      {/* SOP Checklist */}
                      <div>
                        <div className="mb-2 flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-medium text-[var(--fg-ink)]">
                            Checklist tahapan SOP servis
                          </h3>
                          <span
                            className={`tabular-nums text-xs font-medium ${
                              allSopDone && totalSop > 0
                                ? "text-[var(--status-ready-fg)]"
                                : "text-[var(--fg-muted)]"
                            }`}
                          >
                            {completedSop} dari {totalSop} selesai ({sopPct}%)
                          </span>
                        </div>
                        <div className="mb-3 h-1 w-full bg-[var(--border-hairline)]">
                          <div
                            className={`h-full transition-all duration-300 ${
                              allSopDone && totalSop > 0
                                ? "bg-[var(--status-ready-fg)]"
                                : "bg-[var(--fg-ink)]"
                            }`}
                            style={{ width: `${sopPct}%` }}
                          />
                        </div>
                        <div
                          className={`grid gap-2.5 ${
                            totalSop === 3 || totalSop >= 5
                              ? "sm:grid-cols-2 lg:grid-cols-3"
                              : "sm:grid-cols-2"
                          }`}
                        >
                          {sortedServices.map((srv) => (
                            <button
                              key={srv.id}
                              type="button"
                              disabled={task.status === "QUEUED"}
                              onClick={() =>
                                handleToggleChecklist(task.id, srv.id, !srv.is_completed)
                              }
                              className={`flex min-h-[46px] items-center justify-between gap-3 border px-3.5 py-2.5 text-left text-xs font-medium transition-colors disabled:opacity-50 sm:text-sm ${
                                srv.is_completed
                                  ? "border-[var(--fg-ink)] bg-[var(--bg-canvas)] text-[var(--fg-ink)]"
                                  : "border-[var(--border-hairline)] bg-white text-[var(--fg-sec)] hover:border-[var(--border-strong)]"
                              }`}
                            >
                              <span className="leading-snug">
                                {srv.service_catalog?.service_name}
                              </span>
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                                  srv.is_completed
                                    ? "border-[var(--fg-ink)] bg-[var(--fg-ink)] text-white"
                                    : "border-[var(--border-strong)] bg-white"
                                }`}
                              >
                                {srv.is_completed && (
                                  <Check className="h-3 w-3" strokeWidth={2.75} />
                                )}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Spare Parts Section */}
                      <div className="border-t border-[var(--border-hairline)] pt-4">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <h3 className="text-sm font-medium text-[var(--fg-ink)]">
                            Permintaan & pemasangan suku cadang
                          </h3>
                          {task.status !== "QUEUED" && (
                            <button
                              type="button"
                              onClick={() => openPartRequestModal(task)}
                              className="min-h-[40px] border border-[var(--fg-ink)] bg-white px-4 py-2 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)]"
                            >
                              Ajukan suku cadang (+ foto)
                            </button>
                          )}
                        </div>

                        {task.work_order_parts.length === 0 ? (
                          <p className="mt-2 text-xs text-[var(--fg-muted)]">
                            Belum ada permintaan suku cadang tambahan pada SPK ini.
                          </p>
                        ) : (
                          <div className="mt-2.5 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                            {task.work_order_parts.map((part) => (
                              <div
                                key={part.id}
                                className="flex flex-col gap-1.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div>
                                  <p className="text-sm font-medium text-[var(--fg-ink)]">
                                    {part.spare_parts?.part_name} ({part.quantity}{" "}
                                    {part.spare_parts?.unit || "pcs"})
                                  </p>
                                  <p className="text-xs text-[var(--fg-muted)]">
                                    {formatRackLabel(part.spare_parts?.rack_location)} ·{" "}
                                    {part.reason_notes}
                                  </p>
                                </div>
                                <span
                                  className={`shrink-0 text-xs font-medium ${partStatusTextColor(part.status)}`}
                                >
                                  {PART_STATUS_LABEL[part.status]}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {hasUnissuedParts && (
                          <p className="mt-2.5 text-xs text-[var(--accent-brake)]">
                            Servis belum dapat ditutup selama masih ada suku cadang yang menunggu
                            persetujuan pelanggan atau belum diserahkan dari gudang.
                          </p>
                        )}
                      </div>

                      {/* Notes & Completion */}
                      {task.status !== "QUEUED" && (
                        <div className="border-t border-[var(--border-hairline)] pt-4">
                          <div className="grid items-start gap-3 sm:grid-cols-3">
                            <div className="sm:col-span-2">
                              <label className="mb-1 block text-xs text-[var(--fg-sec)]">
                                Catatan teknis & rekomendasi servis berikutnya
                              </label>
                              <textarea
                                rows={2}
                                value={notesDraft[task.id] ?? ""}
                                onChange={(e) =>
                                  setNotesDraft((prev) => ({ ...prev, [task.id]: e.target.value }))
                                }
                                placeholder="Filter udara dibersihkan, anjurkan ganti saat servis berikutnya."
                                className="w-full resize-none border border-[var(--border-strong)] px-3.5 py-2 text-sm leading-snug outline-none focus:border-[var(--fg-ink)]"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs text-[var(--fg-sec)]">
                                Target servis berikut (km)
                              </label>
                              <input
                                type="number"
                                value={kmDraft[task.id] ?? ""}
                                onChange={(e) =>
                                  setKmDraft((prev) => ({ ...prev, [task.id]: e.target.value }))
                                }
                                className="h-[42px] w-full border border-[var(--border-strong)] px-3.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                              />
                            </div>
                          </div>

                          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <p className="text-xs text-[var(--fg-muted)]">
                              {hasUnissuedParts
                                ? "Tombol tutup servis terkunci hingga suku cadang diserahkan gudang."
                                : !allSopDone
                                  ? "Centang seluruh item SOP untuk menyelesaikan servis."
                                  : "Semua SOP dan suku cadang siap untuk diselesaikan."}
                            </p>
                            <div className="flex flex-wrap justify-end gap-2.5">
                              {task.status === "IN_PROGRESS" && (
                                <button
                                  type="button"
                                  disabled={cannotProceedStage}
                                  onClick={() => handleCompleteStage(task, "TESTING")}
                                  className="min-h-[42px] border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)] disabled:cursor-not-allowed disabled:opacity-45"
                                >
                                  Masuk uji jalan & cuci
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={cannotFinishService}
                                onClick={() => handleCompleteStage(task, "READY_FOR_PICKUP")}
                                className="min-h-[42px] bg-[var(--fg-ink)] px-5 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Selesaikan servis (siap diambil)
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-white">
            <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 py-4">
              <h2 className="text-base font-medium text-[var(--fg-ink)]">
                Daftar unit selesai ({finishedToday.length})
              </h2>
              <span className="text-xs text-[var(--fg-muted)]">
                Klik baris untuk melihat ringkasan pengerjaan
              </span>
            </div>
            {finishedToday.length === 0 ? (
              <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                Belum ada unit yang selesai dari {session.assignedPit} hari ini.
              </p>
            ) : (
              finishedToday.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTask(t)}
                  className="flex w-full flex-col gap-3 px-6 py-4 text-left transition-colors hover:bg-[var(--bg-canvas)]/70 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    {t.motorcycles?.plate_number && (
                      <LicensePlate plate={t.motorcycles.plate_number} size="sm" />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--fg-ink)]">
                        {t.spk_number} · {t.motorcycles?.brand} {t.motorcycles?.model_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                        {t.customers?.full_name || "Pelanggan"} ·{" "}
                        {t.service_packages?.package_name || "Servis Berkala"} ·{" "}
                        {formatDateTimeWib(t.completed_at || t.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="text-xs font-medium text-[var(--status-ready-fg)]">
                      {WORK_ORDER_STATUS_LABEL[t.status]}
                    </span>
                    <span className="text-xs font-medium text-[var(--fg-ink)] underline underline-offset-4">
                      Detail
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Completed Task Summary Modal */}
      <ModalFrame
        open={Boolean(detailTask)}
        title="Ringkasan pengerjaan selesai"
        subtitle={
          detailTask
            ? `${detailTask.spk_number} · ${detailTask.motorcycles?.plate_number || ""}`
            : ""
        }
        maxWidthClass="max-w-xl"
        onClose={() => setDetailTask(null)}
      >
        {detailTask && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-4 border-b border-[var(--border-hairline)] pb-4">
              {detailTask.motorcycles?.plate_number && (
                <LicensePlate plate={detailTask.motorcycles.plate_number} size="sm" />
              )}
              <div>
                <p className="text-base font-medium text-[var(--fg-ink)]">
                  {detailTask.motorcycles?.brand} {detailTask.motorcycles?.model_name}
                </p>
                <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                  Pemilik: {detailTask.customers?.full_name || "-"} ·{" "}
                  {detailTask.service_packages?.package_name || "Servis Berkala"}
                </p>
                <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                  Selesai: {formatDateTimeWib(detailTask.completed_at || detailTask.created_at)}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-medium text-[var(--fg-muted)]">
                Tahapan SOP dikerjakan ({detailTask.work_order_services.length})
              </p>
              <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                {[...detailTask.work_order_services]
                  .sort((a, b) => a.id.localeCompare(b.id))
                  .map((srv) => (
                    <div
                      key={srv.id}
                      className="flex items-center justify-between py-2 text-sm text-[var(--fg-ink)]"
                    >
                      <span>{srv.service_catalog?.service_name}</span>
                      <span className="text-xs font-medium text-[var(--status-ready-fg)]">
                        {srv.is_completed ? "Selesai" : "Belum"}
                      </span>
                    </div>
                  ))}
              </div>
            </div>

            {detailTask.work_order_parts.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-medium text-[var(--fg-muted)]">
                  Suku cadang tercatat
                </p>
                <div className="divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                  {detailTask.work_order_parts.map((part) => (
                    <div
                      key={part.id}
                      className="flex items-center justify-between py-2 text-sm"
                    >
                      <span className="text-[var(--fg-ink)]">
                        {part.spare_parts?.part_name} ({part.quantity}{" "}
                        {part.spare_parts?.unit || "pcs"})
                      </span>
                      <span className={`text-xs font-medium ${partStatusTextColor(part.status)}`}>
                        {PART_STATUS_LABEL[part.status]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <p className="font-medium text-[var(--fg-muted)]">Catatan mekanik</p>
                <p className="mt-1 leading-relaxed text-[var(--fg-ink)]">
                  {detailTask.mechanic_notes || "Tidak ada catatan tambahan."}
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-3.5 text-xs">
                <p className="font-medium text-[var(--fg-muted)]">Target servis berikutnya</p>
                <p className="tabular-nums mt-1 text-sm font-medium text-[var(--fg-ink)]">
                  {detailTask.next_service_km_target
                    ? `${formatNumberId(detailTask.next_service_km_target)} km`
                    : "-"}
                </p>
              </div>
            </div>
          </div>
        )}
      </ModalFrame>

      {/* Request Part + Worn Photo Modal */}
      <ModalFrame
        open={Boolean(partModalTask)}
        title="Ajukan suku cadang tambahan"
        subtitle={
          partModalTask
            ? `${partModalTask.spk_number} · ${partModalTask.motorcycles?.plate_number}`
            : ""
        }
        onClose={() => setPartModalTask(null)}
      >
        <form onSubmit={handleSubmitPartRequest} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Pilih suku cadang dari katalog gudang
            </label>
            <select
              required
              value={selectedPartId}
              onChange={(e) => setSelectedPartId(e.target.value)}
              className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            >
              {spareParts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.part_name} · {formatRupiah(p.selling_price)} (stok {p.current_stock} {p.unit},{" "}
                  {formatRackLabel(p.rack_location)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">Jumlah diminta</label>
              <input
                type="number"
                min={1}
                max={10}
                required
                value={partQty}
                onChange={(e) => setPartQty(e.target.value)}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Bukti foto komponen aus
              </label>
              <div className="flex gap-2">
                <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[var(--border-strong)] bg-white px-3 py-2.5 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]">
                  <Camera className="h-4 w-4 text-[var(--fg-sec)]" strokeWidth={1.5} />
                  {compressing ? "Kompresi..." : "Unggah foto"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setWornPhotoUrl("/images/worn-vbelt.jpg")}
                  className="border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-raised)]"
                >
                  Contoh
                </button>
              </div>
            </div>
          </div>

          {wornPhotoUrl && (
            <img
              src={wornPhotoUrl}
              alt="Pratinjau foto komponen aus"
              className="max-h-48 w-full border border-[var(--border-hairline)] object-cover"
            />
          )}

          <div>
            <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
              Alasan teknis untuk pelanggan
            </label>
            <textarea
              required
              rows={3}
              value={reasonNotes}
              onChange={(e) => setReasonNotes(e.target.value)}
              placeholder="Gigi V-Belt mulai retak rambut dan berisiko putus di perjalanan."
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--border-hairline)] pt-4">
            <button
              type="button"
              onClick={() => setPartModalTask(null)}
              className="border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={requestBusy || compressing}
              className="bg-[var(--accent-brake)] px-5 py-2.5 text-xs font-medium text-white hover:bg-[var(--accent-brake-hover)] disabled:opacity-60"
            >
              {requestBusy ? "Mengirim usulan..." : "Kirim usulan ke pelanggan"}
            </button>
          </div>
        </form>
      </ModalFrame>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </PortalSidebarShell>
  );
}

export function MechanicPitClient({
  view = "aktif",
}: {
  view?: "aktif" | "selesai";
}) {
  const [session, setSession] = useState<StaffSession | null>(null);

  if (!session) {
    return (
      <StaffGate
        requiredRole="MECHANIC"
        title="Stasiun kerja pit mekanik"
        description="Akses daftar SPK khusus pit Anda, jalankan checklist SOP servis, kirim foto komponen aus untuk persetujuan pelanggan, dan pantau kesiapan part dari gudang."
        heroImage="/images/login-mechanic.jpg"
        heroImageAlt="Kepala mekanik BengkelPro di pit kerja modern"
        heroCaption="Dirancang ramah tablet & sentuhan di samping lift hidrolik bengkel."
        demoAccounts={[
          {
            label: "Agus Santoso",
            subtitle: "Pit 1 · Matic besar (ada SPK aktif)",
            email: "mekanik1@bengkelpro.id",
            pin: "4001",
          },
          {
            label: "Deni Nugroho",
            subtitle: "Pit 2 · Injeksi & pengereman",
            email: "mekanik2@bengkelpro.id",
            pin: "4002",
          },
          {
            label: "Ilham Hidayat",
            subtitle: "Pit 3 · Servis cepat",
            email: "mekanik3@bengkelpro.id",
            pin: "4003",
          },
        ]}
        onAuthenticated={setSession}
      />
    );
  }

  return (
    <MechanicPitInner
      session={session}
      viewMode={view}
      onLogout={() => {
        clearStaffSession("MECHANIC");
        setSession(null);
      }}
    />
  );
}
