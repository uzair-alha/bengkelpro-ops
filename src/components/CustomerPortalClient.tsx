"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";
import { ModalFrame } from "@/components/ModalFrame";
import { LicensePlate } from "@/components/LicensePlate";
import { ToastMessage, ToastStack } from "@/components/Toast";
import {
  formatDurationId,
  getBookingStatusLabel,
  isBookingActionable,
} from "@/lib/booking-schedule";
import {
  CustomerSession,
  formatDateId,
  formatDateTimeWib,
  formatNumberId,
  formatRupiah,
  formatWhatsAppUrl,
  getStepperIndex,
  INSPECTION_POINTS,
  InspectionCondition,
  PART_STATUS_LABEL,
  PartRequestStatus,
  WORK_ORDER_STATUS_LABEL,
  WORK_ORDER_STEPS,
  WorkOrderStatus,
} from "@/lib/types";

const SESSION_KEY = "bengkelpro_customer_session";

const DEMO_CUSTOMERS = [
  {
    label: "Rizky Pratama",
    vehicle: "Honda Vario 160 (2 usulan part aus siap disetujui sekaligus)",
    plate: "B 4123 TZX",
    pin: "1101",
  },
  {
    label: "Laras Kusuma",
    vehicle: "Honda Supra X 125 (booking multi-paket menunggu konfirmasi + riwayat tidak hadir)",
    plate: "B 2945 MNB",
    pin: "1106",
  },
  {
    label: "Anita Wijaya",
    vehicle: "Yamaha NMAX 155 (part disetujui, antre gudang)",
    plate: "B 3890 SIK",
    pin: "1102",
  },
];

interface WorkOrderPartRow {
  id: string;
  quantity: number;
  unit_price: number;
  status: PartRequestStatus;
  worn_photo_url: string | null;
  reason_notes: string | null;
  approved_at: string | null;
  issued_at: string | null;
  created_at?: string;
  spare_parts: {
    id: string;
    sku: string;
    part_name: string;
    category: string;
    unit: string;
    photo_url?: string | null;
  } | null;
}

interface WorkOrderServiceRow {
  id: string;
  service_fee: number;
  is_completed: boolean;
  service_catalog: {
    id: string;
    service_name: string;
    category: string;
  } | null;
}

interface WorkOrderRecord {
  id: string;
  spk_number: string;
  assigned_pit: string;
  status: WorkOrderStatus;
  complaint_notes: string | null;
  initial_estimate_idr: number;
  final_total_idr: number;
  mechanic_notes: string | null;
  next_service_km_target: number | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  service_packages: {
    package_name: string;
    category: string;
    base_price: number;
    estimated_duration_minutes: number;
  } | null;
  mechanic: {
    full_name: string;
    assigned_pit: string | null;
    phone_number: string;
  } | null;
  advisor: {
    full_name: string;
    phone_number: string;
  } | null;
  physical_inspections: Record<string, unknown> | null;
  work_order_services: WorkOrderServiceRow[];
  work_order_parts: WorkOrderPartRow[];
  invoices: Array<{
    invoice_number: string;
    grand_total: number;
    payment_method: string;
    paid_at: string;
  }>;
}

interface CustomerDashboardData {
  serverToday: string;
  customer: {
    id: string;
    full_name: string;
    phone_number: string;
    email: string | null;
  };
  motorcycle: {
    id: string;
    plate_number: string;
    brand: string;
    model_name: string;
    vehicle_type: string;
    production_year: number;
    engine_cc: number;
    current_odometer: number;
  };
  activeWorkOrder: WorkOrderRecord | null;
  historyWorkOrders: WorkOrderRecord[];
  bookings: Array<{
    id: string;
    booking_code: string;
    scheduled_date: string;
    scheduled_time: string;
    status: string;
    complaint_notes: string | null;
    total_duration_minutes?: number | null;
    estimated_total_idr?: number | null;
    selected_package_names?: string[];
    confirmed_at?: string | null;
    cancel_reason?: string | null;
    service_packages: {
      package_name: string;
      base_price: number;
      estimated_duration_minutes?: number;
    } | null;
  }>;
  recommendation: {
    nextServiceKm: number;
    kmRemaining: number;
    intervalNote: string;
  };
}

const STEP_DESCRIPTIONS: Record<string, string> = {
  QUEUED: "Motor terdaftar dan menunggu naik ke lift pit bengkel.",
  INSPECTION: "Pemeriksaan fisik 9 titik sedang dicatat bersama Service Advisor.",
  IN_PROGRESS: "Mekanik pit sedang mengerjakan tahapan SOP servis kendaraan Anda.",
  PARTS: "Menunggu persetujuan dan penyiapan suku cadang tambahan dari gudang.",
  TESTING: "Pengujian performa akhir, cek keamanan, dan pencucian kendaraan.",
  READY: "Motor selesai dikerjakan dan siap diambil di meja kasir.",
};

function quietConditionLabel(cond: InspectionCondition): string {
  if (cond === "GOOD") return "Baik";
  if (cond === "ATTENTION_NEEDED") return "Perlu perhatian";
  return "Perlu ganti";
}

function quietConditionColor(cond: InspectionCondition): string {
  if (cond === "GOOD") return "text-[var(--fg-muted)]";
  if (cond === "ATTENTION_NEEDED") return "font-medium text-[var(--status-warn-fg)]";
  return "font-medium text-[var(--accent-brake)]";
}

export function CustomerPortalClient() {
  const searchParams = useSearchParams();
  const queryPlate = searchParams.get("plate") || "";
  const queryPin = searchParams.get("pin") || "";

  const [session, setSession] = useState<CustomerSession | null>(null);
  const [plateInput, setPlateInput] = useState(queryPlate);
  const [pinInput, setPinInput] = useState(queryPin);
  const [showPin, setShowPin] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [data, setData] = useState<CustomerDashboardData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState<"progres" | "riwayat">("progres");
  const [lightboxItem, setLightboxItem] = useState<WorkOrderPartRow | null>(null);
  const [confirmDecision, setConfirmDecision] = useState<{
    mode: "SINGLE" | "BATCH";
    decision: "APPROVED" | "REJECTED";
    items: WorkOrderPartRow[];
  } | null>(null);
  const [decisionBusyId, setDecisionBusyId] = useState<string | null>(null);
  const [bookingBusyId, setBookingBusyId] = useState<string | null>(null);
  const [confirmCancelBookingId, setConfirmCancelBookingId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const authenticate = useCallback(async (plate: string, pin: string) => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/customer/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plateNumber: plate, accessPin: pin }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || "Gagal masuk ke portal pelanggan.");
        return;
      }
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(json.session));
      setActiveTab("progres");
      setConfirmCancelBookingId(null);
      setSession(json.session);
    } catch {
      setAuthError("Gangguan jaringan saat memverifikasi nomor polisi dan PIN.");
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      if (queryPlate && queryPin) {
        void authenticate(queryPlate, queryPin);
        return;
      }
      try {
        const raw = sessionStorage.getItem(SESSION_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CustomerSession;
          if (parsed?.motorcycleId) setSession(parsed);
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => window.clearTimeout(t);
  }, [queryPlate, queryPin, authenticate]);

  const fetchDashboard = useCallback(async (motorcycleId: string, silent = false) => {
    if (!silent) setLoadingData(true);
    try {
      const res = await fetch(
        `/api/customer?motorcycleId=${encodeURIComponent(motorcycleId)}`
      );
      if (res.ok) {
        setData((await res.json()) as CustomerDashboardData);
      }
    } catch {
      // silent fail on background poll
    } finally {
      if (!silent) setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!session?.motorcycleId) return;
    const t = window.setTimeout(() => {
      void fetchDashboard(session.motorcycleId, false);
    }, 0);
    return () => window.clearTimeout(t);
  }, [session?.motorcycleId, fetchDashboard]);

  // Silent 8s background auto-refresh
  useEffect(() => {
    if (!session?.motorcycleId) return;
    const timer = setInterval(() => {
      if (document.hidden || lightboxItem || confirmDecision) return;
      void fetchDashboard(session.motorcycleId, true);
    }, 8000);
    return () => clearInterval(timer);
  }, [session?.motorcycleId, lightboxItem, confirmDecision, fetchDashboard]);

  function handleLogout() {
    sessionStorage.removeItem(SESSION_KEY);
    setActiveTab("progres");
    setConfirmCancelBookingId(null);
    setSession(null);
    setData(null);
  }

  async function handlePartDecision(itemId: string, decision: "APPROVED" | "REJECTED") {
    if (!session) return;
    setDecisionBusyId(itemId);
    try {
      const res = await fetch("/api/customer/parts-approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          decision,
          customerName: session.customerName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal memproses persetujuan.");
        return;
      }
      pushToast("success", json.message || "Keputusan Anda berhasil dicatat.");
      setLightboxItem(null);
      setConfirmDecision(null);
      await fetchDashboard(session.motorcycleId, true);
    } catch {
      pushToast("error", "Gagal menghubungi server. Coba kembali.");
    } finally {
      setDecisionBusyId(null);
    }
  }

  async function handleBatchPartDecision(itemIds: string[], decision: "APPROVED" | "REJECTED") {
    if (!session || itemIds.length === 0) return;
    setDecisionBusyId("BATCH");
    try {
      const res = await fetch("/api/customer/parts-approval", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemIds,
          decision,
          customerName: session.customerName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal memproses persetujuan gabungan.");
        return;
      }
      pushToast("success", json.message || "Seluruh usulan suku cadang berhasil diproses.");
      setLightboxItem(null);
      setConfirmDecision(null);
      await fetchDashboard(session.motorcycleId, true);
    } catch {
      pushToast("error", "Gagal menghubungi server. Coba kembali.");
    } finally {
      setDecisionBusyId(null);
    }
  }

  async function handleBookingAction(bookingId: string, action: "CONFIRM" | "CANCEL") {
    if (!session) return;
    setBookingBusyId(bookingId);
    try {
      const res = await fetch(`/api/bookings/${bookingId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          actorRole: "Pelanggan",
          actorName: session.customerName,
          reason: action === "CANCEL" ? "Dibatalkan pelanggan melalui Portal Pelanggan" : undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal memperbarui status jadwal booking.");
        return;
      }
      pushToast("success", json.message || "Status jadwal booking diperbarui.");
      setConfirmCancelBookingId(null);
      await fetchDashboard(session.motorcycleId, true);
    } catch {
      pushToast("error", "Gagal menghubungi server. Coba kembali.");
    } finally {
      setBookingBusyId(null);
    }
  }

  // Login Gate (0px Split Hero Desktop + Compact Mobile Card)
  if (!session) {
    return (
      <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-ink)]">
        <header className="border-b border-[var(--border-hairline)] bg-white">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
            <Link
              href="/beranda"
              className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[var(--fg-ink)]"
            >
              <BrandMark size={32} />
              <span>BengkelPro</span>
            </Link>
            <div className="flex items-center gap-5 text-xs text-[var(--fg-sec)]">
              <Link href="/beranda" className="hover:text-[var(--fg-ink)]">
                Beranda
              </Link>
              <Link href="/booking" className="font-medium text-[var(--accent-brake)]">
                Booking servis
              </Link>
            </div>
          </div>
        </header>

        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:px-6">
          <div className="overflow-hidden border border-[var(--border-hairline)] bg-white md:grid md:grid-cols-12">
            <div className="h-1 w-full bg-[var(--fg-ink)] md:hidden" />

            {/* Desktop Split Hero Left */}
            <div className="relative hidden min-h-[500px] flex-col justify-end overflow-hidden bg-[var(--dark-surface)] md:col-span-5 md:flex">
              <img
                src="/images/workshop-pit-inspection.jpg"
                alt="Inspeksi sepeda motor pelanggan di pit kerja BengkelPro"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="relative z-10 p-6 text-white">
                <p className="text-xs text-neutral-300">Portal pelanggan</p>
                <p className="mt-1.5 text-xl font-medium leading-snug">
                  Pantau progres motor dan setujui suku cadang langsung dari ponsel
                </p>
                <p className="mt-2 text-xs leading-relaxed text-neutral-300">
                  Riwayat kilometer, lembar inspeksi 9 titik, dan nota servis tersimpan otomatis.
                </p>
              </div>
            </div>

            {/* Right Login Form */}
            <div className="p-6 sm:p-8 md:col-span-7 md:p-10">
              <div className="mb-6">
                <p className="text-xs text-[var(--fg-muted)]">Akses pemilik kendaraan</p>
                <h1 className="mt-2 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                  Masuk ke portal pelanggan
                </h1>
                <p className="mt-1.5 text-sm text-[var(--fg-sec)]">
                  Masukkan nomor polisi motor dan PIN 4 digit yang tertera pada tiket booking Anda.
                </p>
              </div>

              {authError && (
                <div className="mb-5 flex items-start gap-2.5 border border-red-300 bg-[var(--alert-brake-bg)] px-4 py-3 text-sm text-[var(--alert-brake-fg)]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{authError}</span>
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void authenticate(plateInput, pinInput);
                }}
                className="space-y-4"
              >
                <div>
                  <label
                    htmlFor="cust-plate"
                    className="mb-1.5 block text-xs font-medium text-[var(--fg-sec)]"
                  >
                    Nomor polisi kendaraan
                  </label>
                  <input
                    id="cust-plate"
                    type="text"
                    required
                    value={plateInput}
                    onChange={(e) => setPlateInput(e.target.value.toUpperCase())}
                    placeholder="B 4123 TZX"
                    className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm font-medium uppercase text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-pin"
                    className="mb-1.5 block text-xs font-medium text-[var(--fg-sec)]"
                  >
                    PIN kendaraan (4 digit)
                  </label>
                  <div className="relative">
                    <input
                      id="cust-pin"
                      type={showPin ? "text" : "password"}
                      inputMode="numeric"
                      maxLength={4}
                      required
                      value={pinInput}
                      onChange={(e) => setPinInput(e.target.value.replace(/\D/g, "").slice(0, 4))}
                      placeholder="4 digit PIN"
                      className="w-full border border-[var(--border-strong)] bg-white py-2.5 pr-11 pl-3.5 text-sm tracking-widest text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((s) => !s)}
                      aria-label={showPin ? "Sembunyikan PIN" : "Lihat PIN"}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 p-1.5 text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
                    >
                      {showPin ? (
                        <EyeOff className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <Eye className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-[var(--fg-ink)] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-neutral-800 disabled:opacity-60"
                >
                  {authLoading ? "Membuka data kendaraan..." : "Lihat status servis motor"}
                </button>
              </form>

              <div className="mt-6 border-t border-[var(--border-hairline)] pt-5">
                <p className="mb-2.5 text-xs font-medium text-[var(--fg-muted)]">
                  Akses cepat pelanggan demo
                </p>
                <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)]">
                  {DEMO_CUSTOMERS.map((acc) => (
                    <button
                      key={acc.plate}
                      type="button"
                      disabled={authLoading}
                      onClick={() => {
                        setPlateInput(acc.plate);
                        setPinInput(acc.pin);
                        void authenticate(acc.plate, acc.pin);
                      }}
                      className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white disabled:opacity-60"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-medium text-[var(--fg-ink)]">
                            {acc.label} · {acc.plate}
                          </span>
                          <span className="tabular-nums font-medium text-[var(--fg-sec)]">
                            PIN {acc.pin}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[var(--fg-muted)]">
                          {acc.vehicle}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-medium text-[var(--accent-brake)]">
                        Masuk
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <SiteFooter compact />
      </div>
    );
  }

  const activeWo = data?.activeWorkOrder ?? null;
  const allWorkOrderParts = [...(activeWo?.work_order_parts ?? [])].sort((a, b) => {
    const rank = (s: PartRequestStatus) =>
      s === "PENDING_APPROVAL" ? 0 : s === "REJECTED" ? 2 : 1;
    return rank(a.status) - rank(b.status);
  });
  const pendingApprovalParts = allWorkOrderParts.filter(
    (p) => p.status === "PENDING_APPROVAL"
  );
  const allPendingPartsTotal = pendingApprovalParts.reduce(
    (sum, p) => sum + Number(p.unit_price) * Number(p.quantity),
    0
  );
  const activeBookings = (data?.bookings ?? []).filter((b) => isBookingActionable(b.status));
  const nextActiveBooking = activeBookings[0] ?? null;
  const isInitialLoading = loadingData && !data;
  const hasPartWaiting = (activeWo?.work_order_parts ?? []).some((p) =>
    ["PENDING_APPROVAL", "REQUESTED", "APPROVED"].includes(p.status)
  );
  const activeStepIdx = activeWo
    ? getStepperIndex(
        activeWo.status,
        Boolean(activeWo.physical_inspections),
        hasPartWaiting
      )
    : -1;

  const baseServiceCost =
    activeWo?.service_packages?.base_price ?? activeWo?.initial_estimate_idr ?? 0;
  const approvedOrIssuedPartsCost = (activeWo?.work_order_parts ?? [])
    .filter((p) => ["ISSUED", "REQUESTED", "APPROVED"].includes(p.status))
    .reduce((sum, p) => sum + Number(p.unit_price) * Number(p.quantity), 0);
  const estimatedRunningTotal = baseServiceCost + approvedOrIssuedPartsCost;

  const currentKm = data?.motorcycle.current_odometer ?? 0;
  const nextKm = data?.recommendation.nextServiceKm ?? currentKm + 2500;
  const kmRatioPct = Math.min(100, Math.max(12, Math.round((currentKm / Math.max(1, nextKm)) * 100)));

  const insp = activeWo?.physical_inspections;
  const inspCounts = insp
    ? INSPECTION_POINTS.reduce(
        (acc, pt) => {
          const val = (insp[pt.key] || "GOOD") as InspectionCondition;
          if (val === "GOOD") acc.good += 1;
          else if (val === "ATTENTION_NEEDED") acc.attn += 1;
          else acc.crit += 1;
          return acc;
        },
        { good: 0, attn: 0, crit: 0 }
      )
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-ink)]">
      {/* Quiet White Topbar with Precision Wrench BrandMark */}
      <header className="no-print sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href="/beranda"
            className="inline-flex shrink-0 items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[var(--fg-ink)]"
          >
            <BrandMark size={32} />
            <span>BengkelPro</span>
          </Link>

          <div className="hidden h-full items-center gap-7 sm:flex">
            <button
              type="button"
              onClick={() => setActiveTab("progres")}
              className={`relative flex h-full items-center text-sm transition-colors focus:outline-none focus-visible:underline ${
                activeTab === "progres"
                  ? "font-medium text-[var(--fg-ink)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
              }`}
            >
              Progres servis
              {pendingApprovalParts.length > 0 && (
                <span className="ml-1.5 text-xs font-medium text-[var(--accent-brake)]">
                  ({pendingApprovalParts.length})
                </span>
              )}
              {activeTab === "progres" && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("riwayat")}
              className={`relative flex h-full items-center text-sm transition-colors focus:outline-none focus-visible:underline ${
                activeTab === "riwayat"
                  ? "font-medium text-[var(--fg-ink)]"
                  : "text-[var(--fg-muted)] hover:text-[var(--fg-ink)]"
              }`}
            >
              Riwayat & jadwal
              {activeTab === "riwayat" && (
                <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
              )}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-4 text-xs">
            <Link href="/beranda" className="hidden text-[var(--fg-sec)] hover:text-[var(--fg-ink)] md:inline">
              Beranda
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[40px] items-center border border-[var(--border-strong)] px-3.5 py-2 font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-raised)] sm:min-h-0 sm:px-3 sm:py-1.5"
            >
              Keluar
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip (Full-Width 44px Touch Targets + Pending Badge) */}
        <div className="grid grid-cols-2 border-t border-[var(--border-hairline)] sm:hidden">
          <button
            type="button"
            onClick={() => setActiveTab("progres")}
            className={`relative flex min-h-[44px] items-center justify-center gap-1.5 text-xs focus:outline-none ${
              activeTab === "progres" ? "font-medium text-[var(--fg-ink)]" : "text-[var(--fg-muted)]"
            }`}
          >
            <span>Progres servis</span>
            {pendingApprovalParts.length > 0 && (
              <span className="font-semibold text-[var(--accent-brake)]">
                ({pendingApprovalParts.length})
              </span>
            )}
            {activeTab === "progres" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("riwayat")}
            className={`relative flex min-h-[44px] items-center justify-center border-l border-[var(--border-hairline)] text-xs focus:outline-none ${
              activeTab === "riwayat" ? "font-medium text-[var(--fg-ink)]" : "text-[var(--fg-muted)]"
            }`}
          >
            Riwayat & jadwal
            {activeTab === "riwayat" && (
              <span className="absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--fg-ink)]" />
            )}
          </button>
        </div>
      </header>

      {/* Full-Width Garage Identity Band (Compact Mobile-First + Editorial Desktop) */}
      <section className="border-b border-[var(--border-hairline)] bg-white">
        <div className="mx-auto grid max-w-7xl gap-4 px-4 py-4 sm:gap-6 sm:px-6 sm:py-6 lg:grid-cols-12 lg:items-center lg:px-8">
          <div className="flex items-start gap-3.5 sm:items-center sm:gap-4 lg:col-span-6">
            <div className="sm:hidden">
              <LicensePlate plate={session.plateNumber} size="sm" />
            </div>
            <div className="hidden sm:block">
              <LicensePlate plate={session.plateNumber} />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-lg font-medium tracking-tight text-[var(--fg-ink)] sm:text-2xl">
                {data?.customer.full_name || session.customerName}
              </h1>
              <p className="mt-0.5 text-xs text-[var(--fg-sec)] sm:mt-1 sm:text-sm">
                {data?.motorcycle.brand || session.brand}{" "}
                {data?.motorcycle.model_name || session.modelName}
                {data?.motorcycle.production_year ? ` · ${data.motorcycle.production_year}` : ""}
                {activeWo ? ` · ${activeWo.spk_number}` : ""}
              </p>
              {activeWo && (
                <p className="mt-0.5 text-[11px] text-[var(--fg-muted)] sm:text-xs">
                  {activeWo.assigned_pit} ({activeWo.mechanic?.full_name || "Menunggu penugasan"}) ·{" "}
                  {activeWo.service_packages?.package_name || "Servis Berkala"}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-[var(--border-hairline)] pt-3.5 sm:gap-5 sm:pt-5 lg:col-span-6 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
            <div>
              <span className="block text-[11px] text-[var(--fg-muted)] sm:text-xs">
                {activeWo ? "Odometer masuk" : "Odometer terakhir"}
              </span>
              <p className="tabular-nums mt-0.5 text-lg font-medium text-[var(--fg-ink)] sm:mt-1 sm:text-2xl">
                {isInitialLoading ? "Memuat..." : `${formatNumberId(currentKm)} km`}
              </p>
              <div className="mt-1.5 h-1 w-full bg-[var(--bg-raised)] sm:mt-2">
                <div
                  style={{ width: isInitialLoading ? "0%" : `${kmRatioPct}%` }}
                  className="h-full bg-[var(--fg-ink)] transition-all"
                />
              </div>
              <p className="mt-1 text-[11px] text-[var(--fg-muted)]">
                {isInitialLoading
                  ? "Menghitung target servis"
                  : `Target servis: ${formatNumberId(nextKm)} km`}
              </p>
            </div>

            <div className="border-l border-[var(--border-hairline)] pl-4 sm:pl-6">
              {activeWo ? (
                <>
                  <span className="block text-[11px] text-[var(--fg-muted)] sm:text-xs">
                    Estimasi berjalan
                  </span>
                  <p className="tabular-nums mt-0.5 text-lg font-medium text-[var(--fg-ink)] sm:mt-1 sm:text-2xl">
                    {formatRupiah(estimatedRunningTotal)}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--fg-muted)] sm:mt-1 sm:text-xs">
                    {pendingApprovalParts.length > 0
                      ? "Belum termasuk usulan part"
                      : "Sesuai rincian pengerjaan"}
                  </p>
                </>
              ) : nextActiveBooking ? (
                <>
                  <span className="block text-[11px] text-[var(--fg-muted)] sm:text-xs">
                    Jadwal booking aktif
                  </span>
                  <p className="tabular-nums mt-0.5 text-base font-medium text-[var(--fg-ink)] sm:mt-1 sm:text-xl">
                    {formatDateId(nextActiveBooking.scheduled_date)}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--fg-muted)] sm:mt-1 sm:text-xs">
                    Pukul {nextActiveBooking.scheduled_time}
                    {String(nextActiveBooking.scheduled_time).includes("WIB") ? "" : " WIB"} ·{" "}
                    {formatRupiah(
                      Number(nextActiveBooking.estimated_total_idr) ||
                        Number(nextActiveBooking.service_packages?.base_price) ||
                        0
                    )}
                  </p>
                </>
              ) : (
                <>
                  <span className="block text-[11px] text-[var(--fg-muted)] sm:text-xs">
                    Status bengkel
                  </span>
                  <p className="mt-0.5 text-base font-medium text-[var(--fg-ink)] sm:mt-1 sm:text-xl">
                    {isInitialLoading ? "Memuat..." : "Tidak ada servis aktif"}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[var(--fg-muted)] sm:mt-1 sm:text-xs">
                    Riwayat perawatan tersimpan rapi
                  </p>
                </>
              )}
              <div className="mt-3 hidden grid-cols-2 gap-2 sm:grid">
                <a
                  href={formatWhatsAppUrl(
                    activeWo?.advisor?.phone_number || "080000000002",
                    `Halo BengkelPro, saya ${session.customerName} pemilik motor ${session.plateNumber}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center whitespace-nowrap border border-[var(--border-strong)] bg-white px-2.5 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:border-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
                >
                  Hubungi advisor
                </a>
                <Link
                  href="/booking"
                  className="inline-flex h-9 items-center justify-center whitespace-nowrap border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
                >
                  Booking jadwal
                </Link>
              </div>
            </div>

            {/* Mobile-First Thumb-Friendly Quick Actions */}
            <div className="col-span-2 grid grid-cols-2 gap-2.5 pt-1 sm:hidden">
              <a
                href={formatWhatsAppUrl(
                  activeWo?.advisor?.phone_number || "080000000002",
                  `Halo BengkelPro, saya ${session.customerName} pemilik motor ${session.plateNumber}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center justify-center border border-[var(--border-strong)] bg-white px-3 text-xs font-medium text-[var(--fg-ink)] active:bg-[var(--bg-raised)]"
              >
                Hubungi advisor
              </a>
              <Link
                href="/booking"
                className="inline-flex min-h-[42px] items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--fg-ink)] active:bg-[var(--bg-raised)]"
              >
                Booking jadwal baru
              </Link>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6 sm:py-8 lg:px-8">
        {loadingData && !data ? (
          <div className="border border-[var(--border-hairline)] bg-white p-8 text-center text-sm text-[var(--fg-muted)]">
            Mengambil status servis terbaru kendaraan Anda...
          </div>
        ) : activeTab === "progres" ? (
          activeWo ? (
            <div className="space-y-5 sm:space-y-8">
              {/* Option 1 (Rel Sinyal) Animated 6-Step Stepper — Mobile View */}
              <div className="border border-[var(--border-hairline)] bg-white p-4 sm:hidden">
                {(() => {
                  const safeIdx = Math.max(0, Math.min(WORK_ORDER_STEPS.length - 1, activeStepIdx));
                  const activeStepObj = WORK_ORDER_STEPS[safeIdx];
                  return (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <span className="relative inline-flex h-2.5 w-2.5 shrink-0">
                            <span className="stepper-ring absolute inset-0 bg-[var(--accent-brake)]" />
                            <span className="relative inline-block h-2.5 w-2.5 bg-[var(--accent-brake)]" />
                          </span>
                          <span className="text-sm font-medium text-[var(--fg-ink)]">
                            {activeStepObj.label}
                          </span>
                        </div>
                        <span className="tabular-nums text-xs text-[var(--fg-muted)]">
                          Tahap {safeIdx + 1} / {WORK_ORDER_STEPS.length}
                        </span>
                      </div>

                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-sec)]">
                        {STEP_DESCRIPTIONS[activeStepObj.key] || "Tahap pengerjaan sedang berlangsung."}
                      </p>

                      <div className="mt-3.5 grid grid-cols-6 gap-1.5">
                        {WORK_ORDER_STEPS.map((step, idx) => {
                          if (idx < safeIdx) {
                            return <div key={step.key} className="h-1.5 bg-[var(--fg-ink)]" />;
                          }
                          if (idx === safeIdx) {
                            return (
                              <div
                                key={step.key}
                                className="relative h-1.5 overflow-hidden bg-[#f1d4ce]"
                              >
                                <span className="stepper-signal absolute inset-y-0 left-0 w-1/2 bg-[var(--accent-brake)]" />
                              </div>
                            );
                          }
                          return <div key={step.key} className="h-1.5 bg-[var(--bg-raised)]" />;
                        })}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px] text-[var(--fg-muted)]">
                        <span className="truncate">
                          {safeIdx > 0
                            ? `Selesai: ${WORK_ORDER_STEPS[safeIdx - 1].label}`
                            : "Tahap awal masuk"}
                        </span>
                        <span className="truncate text-right">
                          {safeIdx < WORK_ORDER_STEPS.length - 1
                            ? `Berikutnya: ${WORK_ORDER_STEPS[safeIdx + 1].label}`
                            : "Tahap terakhir"}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>

              {/* Option 1 (Rel Sinyal) Animated 6-Step Stepper — Desktop View */}
              <div className="hidden border border-[var(--border-hairline)] bg-white px-6 py-5 sm:block">
                {(() => {
                  const safeIdx = Math.max(0, Math.min(WORK_ORDER_STEPS.length - 1, activeStepIdx));
                  const totalSegs = WORK_ORDER_STEPS.length - 1;
                  // Align track cleanly with the center of first and last columns (1/12 .. 11/12)
                  const completedPct = (safeIdx / totalSegs) * 100;
                  const segPct = 100 / totalSegs;
                  const activeSegLeft = Math.max(0, (safeIdx - 1) * segPct);

                  return (
                    <div className="relative pt-1">
                      {/* Rail span from center of col 1 to center of col 6 */}
                      <div className="pointer-events-none absolute top-[11px] right-[8.333%] left-[8.333%] h-[2px] bg-[var(--border-hairline)]">
                        <div
                          style={{ width: `${completedPct}%` }}
                          className="h-full bg-[var(--fg-ink)] transition-all duration-500"
                        />
                        {safeIdx > 0 && (
                          <div
                            style={{ left: `${activeSegLeft}%`, width: `${segPct}%` }}
                            className="absolute top-[-1px] h-[4px] overflow-hidden"
                          >
                            <div className="stepper-signal h-full w-1/2 bg-[var(--accent-brake)]" />
                          </div>
                        )}
                      </div>

                      <div className="relative grid grid-cols-6 gap-2">
                        {WORK_ORDER_STEPS.map((step, idx) => {
                          const done = idx < safeIdx;
                          const current = idx === safeIdx;
                          return (
                            <div key={step.key} className="flex flex-col items-center text-center">
                              <span className="relative inline-flex h-4 w-4 items-center justify-center">
                                {current && (
                                  <span className="stepper-ring absolute inset-0 border border-[var(--accent-brake)]" />
                                )}
                                <span
                                  className={`relative h-3 w-3 border ${
                                    current
                                      ? "border-[var(--accent-brake)] bg-[var(--accent-brake)]"
                                      : done
                                        ? "border-[var(--fg-ink)] bg-[var(--fg-ink)]"
                                        : "border-[var(--border-strong)] bg-white"
                                  }`}
                                />
                              </span>
                              <span
                                className={`mt-3 text-xs ${
                                  current
                                    ? "font-semibold text-[var(--fg-ink)]"
                                    : done
                                      ? "text-[var(--fg-sec)]"
                                      : "text-[var(--fg-muted)]"
                                }`}
                              >
                                {step.label}
                              </span>
                              <span
                                className={`mt-0.5 text-[11px] ${
                                  current ? "font-medium text-[var(--accent-brake)]" : "text-[var(--fg-muted)]"
                                }`}
                              >
                                {current ? "Berlangsung" : done ? "Selesai" : "Menunggu"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Main 12-Col Grid matching V3 FigCraft */}
              <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
                {/* Left 7-Col: Evidence-First Approval + SOP & Mini History */}
                <div className="space-y-5 sm:space-y-6 lg:col-span-7">
                  {/* Combined Batch Summary when > 1 spare part awaits customer approval */}
                  {pendingApprovalParts.length > 1 && (
                    <div className="flex flex-col gap-3.5 border border-[var(--border-strong)] bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                      <div>
                        <p className="text-sm font-medium text-[var(--fg-ink)]">
                          {pendingApprovalParts.length} usulan suku cadang menunggu persetujuan
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--fg-sec)]">
                          Total tambahan jika disetujui semua:{" "}
                          <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                            {formatRupiah(allPendingPartsTotal)}
                          </span>{" "}
                          · Estimasi akhir menjadi{" "}
                          <span className="tabular-nums font-semibold text-[var(--fg-ink)]">
                            {formatRupiah(estimatedRunningTotal + allPendingPartsTotal)}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={decisionBusyId !== null}
                        onClick={() =>
                          setConfirmDecision({
                            mode: "BATCH",
                            decision: "APPROVED",
                            items: pendingApprovalParts,
                          })
                        }
                        className="inline-flex min-h-[44px] w-full shrink-0 items-center justify-center bg-[var(--accent-brake)] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60 sm:w-auto"
                      >
                        {decisionBusyId === "BATCH"
                          ? "Menyimpan..."
                          : `Setujui semua (${pendingApprovalParts.length} part)`}
                      </button>
                    </div>
                  )}

                  {/* Persistent Parts Workstation: Pending + Decided (Approved / Rejected) */}
                  {allWorkOrderParts.map((item) => {
                    const isPending = item.status === "PENDING_APPROVAL";
                    const isRejected = item.status === "REJECTED";
                    const isApproved = !isPending && !isRejected;
                    const itemTotal = item.unit_price * item.quantity;

                    return (
                      <div
                        key={item.id}
                        className={`border p-5 sm:p-6 ${
                          isRejected
                            ? "border-[var(--border-hairline)] bg-[var(--bg-canvas)]/70"
                            : isApproved
                              ? "border-[var(--border-hairline)] border-t-2 border-t-[var(--status-ready-fg)] bg-white"
                              : "border-[var(--border-hairline)] bg-white"
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <h2 className="text-base font-medium text-[var(--fg-ink)] sm:text-lg">
                              {isPending
                                ? "Konfirmasi penggantian suku cadang"
                                : isApproved
                                  ? "Penggantian suku cadang disetujui"
                                  : "Usulan suku cadang ditolak"}
                            </h2>
                            {!isPending && (
                              <span
                                className={`px-2 py-0.5 text-[11px] font-medium ${
                                  isApproved
                                    ? "bg-[var(--status-ready-bg)] text-[var(--status-ready-fg)]"
                                    : "bg-[var(--bg-raised)] text-[var(--fg-sec)]"
                                }`}
                              >
                                {isApproved ? "Disetujui" : "Ditolak"}
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-[var(--fg-muted)]">
                            {activeWo.assigned_pit} ·{" "}
                            {formatDateTimeWib(
                              (isApproved ? item.approved_at : null) ||
                                item.created_at ||
                                activeWo.created_at
                            )}
                          </span>
                        </div>

                        <div className="mt-5 grid gap-5 sm:grid-cols-12 sm:gap-6">
                          {item.worn_photo_url && (
                            <div className="sm:col-span-5">
                              <button
                                type="button"
                                onClick={() => setLightboxItem(item)}
                                className={`block w-full border border-[var(--border-hairline)] bg-black text-left ${
                                  isRejected ? "opacity-65" : ""
                                }`}
                              >
                                <img
                                  src={item.worn_photo_url}
                                  alt="Foto bukti komponen aus"
                                  className="aspect-[4/3] w-full object-cover"
                                />
                                <span className="block bg-[var(--bg-canvas)] px-3 py-1.5 text-[11px] text-[var(--fg-sec)]">
                                  Lihat foto aktual lebih besar
                                </span>
                              </button>
                            </div>
                          )}

                          <div className={item.worn_photo_url ? "sm:col-span-7" : "sm:col-span-12"}>
                            <h3
                              className={`text-lg font-medium ${
                                isRejected
                                  ? "text-[var(--fg-sec)] line-through"
                                  : "text-[var(--fg-ink)]"
                              }`}
                            >
                              {item.spare_parts?.part_name || "Suku Cadang Tambahan"}
                            </h3>
                            <p className="mt-1 text-xs text-[var(--fg-sec)]">
                              {item.quantity} {item.spare_parts?.unit || "pcs"} ·{" "}
                              {isRejected ? "Tidak ditambahkan (" : "Tambahan "}
                              <span
                                className={`tabular-nums font-medium ${
                                  isRejected
                                    ? "text-[var(--fg-muted)] line-through"
                                    : "text-[var(--fg-ink)]"
                                }`}
                              >
                                {formatRupiah(itemTotal)}
                              </span>
                              {isRejected ? ")" : " (jasa pasang termasuk paket)"}
                            </p>

                            <div className="mt-4 flex items-start gap-3 border-y border-[var(--border-hairline)] py-4">
                              <img
                                src="/images/login-mechanic.jpg"
                                alt={activeWo.mechanic?.full_name || "Mekanik pit"}
                                className="h-10 w-10 shrink-0 border border-[var(--border-hairline)] object-cover"
                              />
                              <div className="text-xs leading-relaxed">
                                <p className="font-medium text-[var(--fg-ink)]">
                                  {activeWo.mechanic?.full_name || "Mekanik Pit"},{" "}
                                  {activeWo.assigned_pit}
                                </p>
                                <p className="mt-1 text-[var(--fg-sec)]">
                                  {item.reason_notes ||
                                    "Ditemukan keausan komponen saat pengerjaan dan disarankan ganti demi keselamatan."}
                                </p>
                              </div>
                            </div>

                            {isPending ? (
                              <>
                                <p className="tabular-nums mt-4 text-xs font-medium text-[var(--fg-ink)]">
                                  {pendingApprovalParts.length > 1
                                    ? `Jika hanya part ini disetujui: ${formatRupiah(estimatedRunningTotal + itemTotal)}`
                                    : `Estimasi baru jika disetujui: ${formatRupiah(estimatedRunningTotal + itemTotal)}`}
                                </p>

                                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                                  <button
                                    type="button"
                                    disabled={decisionBusyId === item.id}
                                    onClick={() =>
                                      setConfirmDecision({
                                        mode: "SINGLE",
                                        decision: "APPROVED",
                                        items: [item],
                                      })
                                    }
                                    className="inline-flex min-h-[44px] w-full items-center justify-center bg-[var(--accent-brake)] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60 sm:flex-1"
                                  >
                                    Setujui penggantian
                                  </button>
                                  <button
                                    type="button"
                                    disabled={decisionBusyId === item.id}
                                    onClick={() =>
                                      setConfirmDecision({
                                        mode: "SINGLE",
                                        decision: "REJECTED",
                                        items: [item],
                                      })
                                    }
                                    className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)] disabled:opacity-60 sm:flex-1"
                                  >
                                    Tolak part tambahan
                                  </button>
                                </div>
                              </>
                            ) : isApproved ? (
                              <div className="mt-4 border border-[var(--border-hairline)] bg-[var(--status-ready-bg)] px-4 py-3 text-xs text-[var(--status-ready-fg)]">
                                <p className="font-medium">
                                  Keputusan Anda: Disetujui ({PART_STATUS_LABEL[item.status]})
                                </p>
                                <p className="mt-0.5 text-[11px] text-[var(--fg-sec)]">
                                  Keputusan sudah dikunci dan biaya {formatRupiah(itemTotal)} telah
                                  dimasukkan ke estimasi berjalan.
                                </p>
                              </div>
                            ) : (
                              <div className="mt-4 border border-[var(--border-hairline)] bg-white px-4 py-3 text-xs text-[var(--fg-sec)]">
                                <p className="font-medium text-[var(--fg-ink)]">
                                  Keputusan Anda: Ditolak
                                </p>
                                <p className="mt-0.5 text-[11px] text-[var(--fg-muted)]">
                                  Keputusan sudah dikunci. Mekanik melanjutkan servis tanpa mengganti
                                  komponen ini dan tanpa tambahan biaya.
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  {/* SOP Checklist (Full Width of Left 7-Col — Balanced with Right 5-Col) */}
                  <div className="border border-[var(--border-hairline)] bg-white p-6">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-medium text-[var(--fg-ink)]">
                        Tahapan pengerjaan SOP
                      </h3>
                      <span className="tabular-nums text-xs text-[var(--fg-muted)]">
                        {activeWo.work_order_services.filter((s) => s.is_completed).length} dari{" "}
                        {activeWo.work_order_services.length} selesai
                      </span>
                    </div>

                    <div className="mt-4 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                      {activeWo.work_order_services.map((srv) => (
                        <div
                          key={srv.id}
                          className="flex items-center justify-between gap-3 py-3.5 text-sm"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`h-3 w-3 shrink-0 border ${
                                srv.is_completed
                                  ? "border-[var(--fg-ink)] bg-[var(--fg-ink)]"
                                  : "border-[var(--border-strong)] bg-white"
                              }`}
                            />
                            <span className="text-[var(--fg-ink)]">
                              {srv.service_catalog?.service_name || "Pengerjaan servis"}
                            </span>
                          </div>
                          <span
                            className={`shrink-0 text-xs ${
                              srv.is_completed
                                ? "text-[var(--fg-muted)]"
                                : "text-[var(--status-warn-fg)]"
                            }`}
                          >
                            {srv.is_completed ? "Selesai" : "Berjalan"}
                          </span>
                        </div>
                      ))}
                    </div>

                    {activeWo.complaint_notes && (
                      <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                        <p className="text-xs font-medium text-[var(--fg-muted)]">
                          Keluhan dicatat saat masuk
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-sec)]">
                          {activeWo.complaint_notes}
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Right 5-Col: Quiet 9-Point Inspection + Cost & Spare Parts Summary */}
                <div className="space-y-5 sm:space-y-6 lg:col-span-5">
                  <div className="border border-[var(--border-hairline)] bg-white p-6">
                    <h3 className="text-lg font-medium text-[var(--fg-ink)]">
                      Inspeksi fisik 9 titik
                    </h3>
                    {inspCounts && (
                      <p className="mt-1 text-xs text-[var(--fg-muted)]">
                        {inspCounts.good} baik · {inspCounts.attn} perhatian · {inspCounts.crit}{" "}
                        perlu ganti
                      </p>
                    )}

                    {insp ? (
                      <>
                        <div className="mt-5 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                          {INSPECTION_POINTS.map((pt) => {
                            const cond = (insp[pt.key] || "GOOD") as InspectionCondition;
                            return (
                              <div
                                key={pt.key}
                                className="flex items-center justify-between gap-2 py-3.5 text-sm"
                              >
                                <span
                                  className={
                                    cond === "GOOD"
                                      ? "text-[var(--fg-ink)]"
                                      : "font-medium text-[var(--fg-ink)]"
                                  }
                                >
                                  {pt.label}
                                </span>
                                <span className={`text-xs ${quietConditionColor(cond)}`}>
                                  {quietConditionLabel(cond)}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {Boolean(insp.fuel_level) && (
                          <div className="mt-5">
                            <div className="flex justify-between text-xs">
                              <span className="text-[var(--fg-muted)]">Bahan bakar masuk</span>
                              <span className="font-medium text-[var(--fg-ink)]">
                                {String(insp.fuel_level)}
                              </span>
                            </div>
                            <div className="mt-2 h-1.5 w-full bg-[var(--bg-raised)]">
                              <div
                                style={{
                                  width: (() => {
                                    const f = String(insp.fuel_level).toLowerCase();
                                    if (f.includes("penuh") || f.includes("100") || f.includes("full")) {
                                      return "100%";
                                    }
                                    if (f.includes("3/4") || f.includes("75")) {
                                      return "75%";
                                    }
                                    if (f.includes("1/2") || f.includes("50") || f.includes("setengah")) {
                                      return "50%";
                                    }
                                    if (f.includes("1/4") || f.includes("25")) {
                                      return "25%";
                                    }
                                    if (f.includes("kosong") || f.includes("cadangan")) {
                                      return "10%";
                                    }
                                    return "50%";
                                  })(),
                                }}
                                className="h-full bg-[var(--fg-ink)]"
                              />
                            </div>
                          </div>
                        )}

                        {Boolean(insp.body_scratches_notes) && (
                          <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                            <p className="text-xs font-medium text-[var(--fg-muted)]">
                              Catatan bodi awal
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--fg-sec)]">
                              {String(insp.body_scratches_notes)}
                            </p>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="mt-4 text-sm text-[var(--fg-muted)]">
                        Lembar inspeksi 9 titik akan tampil setelah Service Advisor menyelesaikan
                        pemeriksaan masuk.
                      </p>
                    )}
                  </div>

                  {/* Cost & Spare Parts Breakdown balanced beneath Inspection */}
                  <div className="border border-[var(--border-hairline)] bg-white p-6">
                    <h3 className="text-base font-medium text-[var(--fg-ink)]">
                      Rincian biaya & suku cadang
                    </h3>

                    <div className="mt-4 space-y-3 border-t border-[var(--border-hairline)] pt-4 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-[var(--fg-ink)]">
                            {activeWo.service_packages?.package_name || "Jasa Servis Berkala"}
                          </p>
                          <p className="mt-0.5 text-[var(--fg-muted)]">Biaya jasa paket</p>
                        </div>
                        <span className="tabular-nums shrink-0 font-medium text-[var(--fg-ink)]">
                          {formatRupiah(baseServiceCost)}
                        </span>
                      </div>

                      {activeWo.work_order_parts.length > 0 ? (
                        activeWo.work_order_parts.map((part) => (
                          <div
                            key={part.id}
                            className="flex items-start justify-between gap-3 border-t border-[var(--border-hairline)] pt-3"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-[var(--fg-ink)]">
                                {part.spare_parts?.part_name} ({part.quantity}x)
                              </p>
                              <p
                                className={`mt-0.5 ${
                                  part.status === "PENDING_APPROVAL"
                                    ? "text-[var(--accent-brake)]"
                                    : part.status === "REJECTED"
                                      ? "text-[var(--fg-muted)] line-through"
                                      : "text-[var(--fg-muted)]"
                                }`}
                              >
                                {PART_STATUS_LABEL[part.status]}
                              </p>
                            </div>
                            <span
                              className={`tabular-nums shrink-0 font-medium ${
                                part.status === "REJECTED"
                                  ? "text-[var(--fg-muted)] line-through"
                                  : "text-[var(--fg-ink)]"
                              }`}
                            >
                              {formatRupiah(part.unit_price * part.quantity)}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="border-t border-[var(--border-hairline)] pt-3 text-[var(--fg-muted)]">
                          Belum ada tambahan suku cadang di luar paket.
                        </p>
                      )}

                      <div className="space-y-1.5 border-t border-[var(--border-hairline)] pt-3">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-medium text-[var(--fg-ink)]">
                            Estimasi berjalan
                          </span>
                          <span className="tabular-nums text-sm font-semibold text-[var(--fg-ink)]">
                            {formatRupiah(estimatedRunningTotal)}
                          </span>
                        </div>
                        {pendingApprovalParts.length > 0 && (
                          <div className="flex items-baseline justify-between gap-2 text-[var(--fg-sec)]">
                            <span>Jika semua usulan disetujui</span>
                            <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                              {formatRupiah(estimatedRunningTotal + allPendingPartsTotal)}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
                      <button
                        type="button"
                        onClick={() => setActiveTab("riwayat")}
                        className="inline-flex min-h-[40px] w-full items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-raised)]"
                      >
                        Lihat seluruh riwayat & jadwal booking
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {nextActiveBooking && (
                <div className="border border-[var(--border-hairline)] bg-white p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-4">
                    <div>
                      <p className="text-xs text-[var(--fg-muted)]">Jadwal booking aktif</p>
                      <h2 className="mt-0.5 text-lg font-medium text-[var(--fg-ink)]">
                        {nextActiveBooking.booking_code}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-[var(--status-warn-fg)]">
                      {getBookingStatusLabel(nextActiveBooking.status)}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
                    <div>
                      <span className="block text-[var(--fg-muted)]">Tanggal & jam</span>
                      <span className="mt-0.5 block text-sm font-medium text-[var(--fg-ink)]">
                        {formatDateId(nextActiveBooking.scheduled_date)}, {nextActiveBooking.scheduled_time}
                        {String(nextActiveBooking.scheduled_time).includes("WIB") ? "" : " WIB"}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--fg-muted)]">Paket & durasi</span>
                      <span className="mt-0.5 block text-sm font-medium text-[var(--fg-ink)]">
                        {nextActiveBooking.selected_package_names &&
                        nextActiveBooking.selected_package_names.length > 0
                          ? nextActiveBooking.selected_package_names.join(" + ")
                          : nextActiveBooking.service_packages?.package_name || "Servis Berkala"}
                      </span>
                      <span className="mt-0.5 block text-[11px] text-[var(--fg-muted)]">
                        Estimasi{" "}
                        {formatDurationId(
                          Number(nextActiveBooking.total_duration_minutes) ||
                            Number(nextActiveBooking.service_packages?.estimated_duration_minutes) ||
                            45
                        )}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--fg-muted)]">Estimasi biaya jasa</span>
                      <span className="tabular-nums mt-0.5 block text-sm font-semibold text-[var(--fg-ink)]">
                        {formatRupiah(
                          Number(nextActiveBooking.estimated_total_idr) ||
                            Number(nextActiveBooking.service_packages?.base_price) ||
                            0
                        )}
                      </span>
                    </div>
                  </div>

                  {nextActiveBooking.status !== "CONFIRMED" && (
                    <p className="mt-4 border-t border-[var(--border-hairline)] pt-3.5 text-xs leading-relaxed text-[var(--fg-sec)]">
                      Pengingat H-1 & H-2 jam: mohon konfirmasi kehadiran agar slot pit mekanik
                      tetap dikunci untuk kendaraan Anda.
                    </p>
                  )}

                  <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                    {nextActiveBooking.status !== "CONFIRMED" && (
                      <button
                        type="button"
                        disabled={bookingBusyId === nextActiveBooking.id}
                        onClick={() => handleBookingAction(nextActiveBooking.id, "CONFIRM")}
                        className="inline-flex min-h-[44px] w-full items-center justify-center bg-[var(--accent-brake)] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60 sm:w-auto"
                      >
                        {bookingBusyId === nextActiveBooking.id
                          ? "Menyimpan..."
                          : "Konfirmasi hadir"}
                      </button>
                    )}
                    {confirmCancelBookingId === nextActiveBooking.id ? (
                      <div className="flex flex-col gap-2 sm:flex-row">
                        <button
                          type="button"
                          disabled={bookingBusyId === nextActiveBooking.id}
                          onClick={() => handleBookingAction(nextActiveBooking.id, "CANCEL")}
                          className="inline-flex min-h-[44px] w-full items-center justify-center bg-[var(--fg-ink)] px-4 py-2.5 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60 sm:w-auto"
                        >
                          Ya, batalkan & lepas slot
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCancelBookingId(null)}
                          className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs text-[var(--fg-sec)] sm:w-auto"
                        >
                          Kembali
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelBookingId(nextActiveBooking.id)}
                        className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-5 py-2.5 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)] sm:w-auto"
                      >
                        Batalkan booking
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div className="border border-[var(--border-hairline)] bg-white p-6 sm:p-8">
                <h2 className="text-base font-medium text-[var(--fg-ink)]">
                  Belum ada pengerjaan di pit saat ini
                </h2>
                <p className="mt-1.5 max-w-xl text-sm text-[var(--fg-sec)]">
                  Setelah motor tiba di bengkel dan Service Advisor menerbitkan SPK, seluruh tahapan
                  pengerjaan pit serta lembar inspeksi 9 titik akan tampil otomatis di sini.
                </p>
              </div>
            </div>
          )
        ) : (
          /* Tab Riwayat & Jadwal */
          <div className="space-y-6">
            {data && (
              <div className="flex flex-col justify-between gap-4 border border-[var(--border-hairline)] bg-white p-6 sm:flex-row sm:items-center">
                <div>
                  <p className="text-xs text-[var(--fg-muted)]">Pengingat servis berkala berikutnya</p>
                  <h2 className="tabular-nums mt-1 text-2xl font-medium text-[var(--fg-ink)]">
                    Target {formatNumberId(data.recommendation.nextServiceKm)} km
                  </h2>
                  <p className="mt-1 text-sm text-[var(--fg-sec)]">
                    Sisa jarak aman sekitar {formatNumberId(data.recommendation.kmRemaining)} km
                    dari odometer terakhir ({formatNumberId(data.motorcycle.current_odometer)} km).{" "}
                    {data.recommendation.intervalNote}
                  </p>
                </div>
                <Link
                  href="/booking"
                  className="shrink-0 bg-[var(--fg-ink)] px-5 py-3 text-center text-xs font-medium text-white transition-colors hover:bg-neutral-800"
                >
                  Jadwalkan servis berikutnya
                </Link>
              </div>
            )}

            {/* Jadwal Booking Mendatang (Sinkron Multi-Paket) */}
            <div className="border border-[var(--border-hairline)] bg-white p-5 sm:p-6">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-lg font-medium text-[var(--fg-ink)]">
                  Jadwal booking kendaraan
                </h3>
                <Link
                  href="/booking"
                  className="hidden text-xs font-medium text-[var(--accent-brake)] hover:text-[var(--accent-brake-hover)] sm:inline"
                >
                  Buat jadwal baru
                </Link>
              </div>
              {!data || data.bookings.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--fg-muted)]">
                  Belum ada jadwal booking aktif untuk kendaraan ini.
                </p>
              ) : (
                <div className="mt-5 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                  {data.bookings.map((bk) => {
                    const pkgLabel =
                      bk.selected_package_names && bk.selected_package_names.length > 0
                        ? bk.selected_package_names.join(" + ")
                        : bk.service_packages?.package_name || "Servis Berkala";
                    const durationMins =
                      Number(bk.total_duration_minutes) ||
                      Number(bk.service_packages?.estimated_duration_minutes) ||
                      45;
                    const estPrice =
                      Number(bk.estimated_total_idr) ||
                      Number(bk.service_packages?.base_price) ||
                      0;
                    const actionable = isBookingActionable(bk.status);
                    const statusLabel = getBookingStatusLabel(bk.status);
                    const statusColor =
                      bk.status === "CONFIRMED" || bk.status === "ARRIVED"
                        ? "text-[var(--status-ready-fg)]"
                        : bk.status === "AWAITING_CONFIRMATION" || bk.status === "BOOKED"
                          ? "text-[var(--status-warn-fg)]"
                          : bk.status === "NO_SHOW"
                            ? "text-[var(--accent-brake)]"
                            : "text-[var(--fg-muted)]";

                    return (
                      <div
                        key={bk.id}
                        className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs sm:justify-start">
                            <span className="font-medium text-[var(--fg-ink)]">
                              {bk.booking_code}
                            </span>
                            <span className="text-[var(--fg-muted)]">
                              {formatDateId(bk.scheduled_date)}, {bk.scheduled_time}
                              {String(bk.scheduled_time).includes("WIB") ? "" : " WIB"}
                            </span>
                            <span className={`font-medium ${statusColor}`}>{statusLabel}</span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-[var(--fg-ink)]">
                            {pkgLabel}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                            Estimasi durasi {formatDurationId(durationMins)}
                          </p>
                          {actionable && bk.status !== "CONFIRMED" && (
                            <p className="mt-1.5 text-xs text-[var(--fg-sec)]">
                              Mohon konfirmasi kehadiran (H-1 / H-2 jam) atau batalkan jika
                              berhalangan agar slot pit bisa dipakai pelanggan lain.
                            </p>
                          )}
                          {bk.cancel_reason && (
                            <p className="mt-1 text-xs text-[var(--fg-muted)]">
                              Keterangan: {bk.cancel_reason}
                            </p>
                          )}

                          {actionable && (
                            <div className="mt-3.5 flex flex-col gap-2 sm:flex-row sm:items-center">
                              {bk.status !== "CONFIRMED" && (
                                <button
                                  type="button"
                                  disabled={bookingBusyId === bk.id}
                                  onClick={() => handleBookingAction(bk.id, "CONFIRM")}
                                  className="inline-flex min-h-[44px] w-full items-center justify-center bg-[var(--accent-brake)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60 sm:w-auto"
                                >
                                  {bookingBusyId === bk.id ? "Menyimpan..." : "Konfirmasi hadir"}
                                </button>
                              )}
                              {confirmCancelBookingId === bk.id ? (
                                <>
                                  <button
                                    type="button"
                                    disabled={bookingBusyId === bk.id}
                                    onClick={() => handleBookingAction(bk.id, "CANCEL")}
                                    className="inline-flex min-h-[44px] w-full items-center justify-center bg-[var(--fg-ink)] px-4 py-2 text-xs font-medium text-white hover:bg-neutral-800 disabled:opacity-60 sm:w-auto"
                                  >
                                    Ya, batalkan booking
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelBookingId(null)}
                                    className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-4 py-2 text-xs text-[var(--fg-sec)] sm:w-auto"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelBookingId(bk.id)}
                                  className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-4 py-2 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)] sm:w-auto"
                                >
                                  Batalkan booking
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                        {estPrice > 0 && (
                          <div className="shrink-0 text-left sm:text-right">
                            <span className="block text-xs text-[var(--fg-muted)]">
                              {actionable ? "Estimasi jasa" : "Estimasi sebelumnya"}
                            </span>
                            <span
                              className={`tabular-nums mt-0.5 block text-sm font-medium ${
                                actionable ? "text-[var(--fg-ink)]" : "text-[var(--fg-muted)]"
                              }`}
                            >
                              {formatRupiah(estPrice)}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="border border-[var(--border-hairline)] bg-white p-6">
              <h3 className="text-lg font-medium text-[var(--fg-ink)]">
                Riwayat perawatan kendaraan
              </h3>
              {!data || data.historyWorkOrders.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--fg-muted)]">
                  Belum ada catatan riwayat servis selesai untuk kendaraan ini.
                </p>
              ) : (
                <div className="mt-5 divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)]">
                  {data.historyWorkOrders.map((wo) => (
                    <div
                      key={wo.id}
                      className="flex flex-col gap-3 py-5 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)]">
                          <span className="font-medium text-[var(--fg-ink)]">{wo.spk_number}</span>
                          <span>·</span>
                          <span>{formatDateId(wo.completed_at || wo.created_at)}</span>
                          <span>·</span>
                          <span className="text-[var(--status-ready-fg)]">
                            {WORK_ORDER_STATUS_LABEL[wo.status]}
                          </span>
                        </div>
                        <p className="mt-1.5 text-base font-medium text-[var(--fg-ink)]">
                          {wo.service_packages?.package_name || "Servis Rutin"}
                        </p>
                        {wo.mechanic_notes && (
                          <p className="mt-1 text-sm text-[var(--fg-sec)]">{wo.mechanic_notes}</p>
                        )}
                        {wo.work_order_parts.filter((p) => p.status === "ISSUED").length > 0 && (
                          <p className="mt-2 text-xs text-[var(--fg-muted)]">
                            Part diganti:{" "}
                            {wo.work_order_parts
                              .filter((p) => p.status === "ISSUED")
                              .map((p) => `${p.spare_parts?.part_name} (${p.quantity}x)`)
                              .join(", ")}
                          </p>
                        )}
                      </div>
                      <div className="text-left sm:text-right">
                        <span className="block text-xs text-[var(--fg-muted)]">Total bayar</span>
                        <span className="tabular-nums mt-0.5 block text-lg font-medium text-[var(--fg-ink)]">
                          {formatRupiah(wo.final_total_idr)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Lightbox Modal for Worn Component Evidence Photo */}
      <ModalFrame
        open={Boolean(lightboxItem)}
        title="Foto bukti komponen aus"
        subtitle={lightboxItem?.spare_parts?.part_name || "Usulan suku cadang tambahan"}
        maxWidthClass="max-w-2xl"
        onClose={() => setLightboxItem(null)}
      >
        {lightboxItem && (
          <div className="space-y-4">
            {lightboxItem.worn_photo_url && (
              <img
                src={lightboxItem.worn_photo_url}
                alt="Foto komponen aus resolusi penuh"
                className="max-h-96 w-full border border-[var(--border-hairline)] object-cover"
              />
            )}
            <div className="flex flex-wrap items-baseline justify-between gap-3 border-t border-[var(--border-hairline)] pt-4">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[var(--fg-muted)]">
                  {lightboxItem.quantity} {lightboxItem.spare_parts?.unit || "pcs"} · jasa pasang
                  termasuk paket
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-sec)]">
                  {lightboxItem.reason_notes}
                </p>
              </div>
              <p className="tabular-nums shrink-0 text-lg font-medium text-[var(--fg-ink)]">
                {formatRupiah(lightboxItem.unit_price * lightboxItem.quantity)}
              </p>
            </div>
            {lightboxItem.status === "PENDING_APPROVAL" ? (
              <div className="flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-4 sm:flex-row">
                <button
                  type="button"
                  disabled={decisionBusyId === lightboxItem.id}
                  onClick={() => {
                    const target = lightboxItem;
                    setLightboxItem(null);
                    setConfirmDecision({
                      mode: "SINGLE",
                      decision: "APPROVED",
                      items: [target],
                    });
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center bg-[var(--accent-brake)] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:opacity-60 sm:flex-1"
                >
                  Setujui penggantian
                </button>
                <button
                  type="button"
                  disabled={decisionBusyId === lightboxItem.id}
                  onClick={() => {
                    const target = lightboxItem;
                    setLightboxItem(null);
                    setConfirmDecision({
                      mode: "SINGLE",
                      decision: "REJECTED",
                      items: [target],
                    });
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)] disabled:opacity-60 sm:flex-1"
                >
                  Tolak part tambahan
                </button>
              </div>
            ) : (
              <div className="border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--fg-sec)]">
                Status keputusan:{" "}
                <span className="font-medium text-[var(--fg-ink)]">
                  {PART_STATUS_LABEL[lightboxItem.status]}
                </span>{" "}
                (sudah dikunci).
              </div>
            )}
          </div>
        )}
      </ModalFrame>

      {/* Final Irreversible Decision Confirmation Modal */}
      <ModalFrame
        open={Boolean(confirmDecision)}
        title={
          confirmDecision?.decision === "APPROVED"
            ? confirmDecision.mode === "BATCH"
              ? `Konfirmasi setujui ${confirmDecision.items.length} suku cadang`
              : "Konfirmasi persetujuan suku cadang"
            : "Konfirmasi penolakan suku cadang"
        }
        subtitle="Pastikan pilihan Anda sudah benar sebelum dikirim"
        maxWidthClass="max-w-lg"
        onClose={() => {
          if (!decisionBusyId) setConfirmDecision(null);
        }}
      >
        {confirmDecision && (
          <div className="space-y-4">
            <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-4">
              {confirmDecision.items.map((it) => (
                <div
                  key={it.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-[var(--fg-ink)]">
                      {it.spare_parts?.part_name || "Suku Cadang"}
                    </p>
                    <p className="text-[11px] text-[var(--fg-muted)]">
                      {it.quantity} {it.spare_parts?.unit || "pcs"}
                    </p>
                  </div>
                  <span className="tabular-nums shrink-0 font-medium text-[var(--fg-ink)]">
                    {formatRupiah(it.unit_price * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            {confirmDecision.decision === "APPROVED" ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--fg-muted)]">Total biaya tambahan</span>
                  <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                    +{" "}
                    {formatRupiah(
                      confirmDecision.items.reduce(
                        (s, it) => s + Number(it.unit_price) * Number(it.quantity),
                        0
                      )
                    )}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium text-[var(--fg-ink)]">
                    Estimasi berjalan setelah disetujui
                  </span>
                  <span className="tabular-nums text-sm font-semibold text-[var(--fg-ink)]">
                    {formatRupiah(
                      estimatedRunningTotal +
                        confirmDecision.items.reduce(
                          (s, it) => s + Number(it.unit_price) * Number(it.quantity),
                          0
                        )
                    )}
                  </span>
                </div>
              </div>
            ) : null}

            <div className="flex items-start gap-2.5 border border-[var(--border-strong)] bg-[var(--status-warn-bg)] px-4 py-3 text-xs leading-relaxed text-[var(--status-warn-fg)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} />
              <div>
                <p className="font-semibold">
                  Keputusan ini bersifat final dan tidak dapat diubah kembali.
                </p>
                <p className="mt-1 text-[var(--fg-sec)]">
                  {confirmDecision.decision === "APPROVED"
                    ? "Setelah disetujui, permintaan suku cadang langsung dikirim ke Gudang untuk disiapkan dan dipasang ke motor Anda."
                    : "Setelah ditolak, mekanik akan melanjutkan servis menggunakan komponen lama tanpa mengganti part ini."}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 border-t border-[var(--border-hairline)] pt-4 sm:flex-row">
              <button
                type="button"
                disabled={decisionBusyId !== null}
                onClick={() => {
                  if (confirmDecision.mode === "BATCH") {
                    void handleBatchPartDecision(
                      confirmDecision.items.map((i) => i.id),
                      confirmDecision.decision
                    );
                  } else if (confirmDecision.items[0]) {
                    void handlePartDecision(confirmDecision.items[0].id, confirmDecision.decision);
                  }
                }}
                className={`inline-flex min-h-[44px] w-full items-center justify-center px-5 py-2.5 text-xs font-medium text-white transition-colors disabled:opacity-60 sm:flex-1 ${
                  confirmDecision.decision === "APPROVED"
                    ? "bg-[var(--accent-brake)] hover:bg-[var(--accent-brake-hover)]"
                    : "bg-[var(--fg-ink)] hover:bg-neutral-800"
                }`}
              >
                {decisionBusyId
                  ? "Menyimpan keputusan..."
                  : confirmDecision.decision === "APPROVED"
                    ? "Ya, setujui sekarang"
                    : "Ya, tolak usulan ini"}
              </button>
              <button
                type="button"
                disabled={decisionBusyId !== null}
                onClick={() => setConfirmDecision(null)}
                className="inline-flex min-h-[44px] w-full items-center justify-center border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)] disabled:opacity-60 sm:flex-1"
              >
                Periksa kembali
              </button>
            </div>
          </div>
        )}
      </ModalFrame>

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
      <SiteFooter compact />
    </div>
  );
}
