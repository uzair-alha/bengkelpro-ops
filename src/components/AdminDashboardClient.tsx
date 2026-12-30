"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  BarChart3,
  Package,
  Pencil,
  Printer,
  Receipt,
  ScrollText,
  Trash2,
  Users,
  Wrench,
} from "lucide-react";
import { PortalSidebarShell } from "@/components/PortalSidebarShell";
import { LicensePlate } from "@/components/LicensePlate";
import { clearStaffSession, StaffGate } from "@/components/StaffGate";
import { ModalFrame } from "@/components/ModalFrame";
import { PrintSheetModal } from "@/components/PrintSheetModal";
import { ToastMessage, ToastStack } from "@/components/Toast";
import {
  AdminAnalyticsData,
  AdminAnalyticsPanel,
} from "@/components/AdminAnalyticsPanel";
import {
  formatDateId,
  formatDateTimeWib,
  formatNumberId,
  formatPartCategoryLabel,
  formatRackLabel,
  formatRupiah,
  PAYMENT_METHOD_LABEL,
  PaymentMethod,
  ROLE_LABEL_ID,
  ServiceCatalogItem,
  SparePartItem,
  StaffMember,
  StaffRole,
  StaffSession,
  WORK_ORDER_STATUS_LABEL,
  WorkOrderStatus,
} from "@/lib/types";

interface ReadyCashierOrder {
  id: string;
  spk_number: string;
  assigned_pit: string;
  mechanic_notes: string | null;
  next_service_km_target: number | null;
  completed_at: string | null;
  computedSubtotalServices: number;
  computedSubtotalParts: number;
  computedGrandTotal: number;
  motorcycles: {
    plate_number: string;
    brand: string;
    model_name: string;
    current_odometer: number;
  } | null;
  customers: { full_name: string; phone_number: string } | null;
  mechanic: { full_name: string } | null;
  service_packages: { package_name: string } | null;
  work_order_services: Array<{
    service_fee: number;
    service_catalog: { service_name: string } | null;
  }>;
  work_order_parts: Array<{
    id: string;
    quantity: number;
    unit_price: number;
    status: string;
    spare_parts: { part_name: string; sku: string; unit: string } | null;
  }>;
}

interface PaidInvoiceRow {
  id: string;
  invoice_number: string;
  subtotal_services: number;
  subtotal_parts: number;
  discount_amount: number;
  grand_total: number;
  payment_method: PaymentMethod;
  paid_at: string;
  cashier: { full_name: string } | null;
  work_orders: {
    spk_number: string;
    assigned_pit: string;
    mechanic_notes: string | null;
    next_service_km_target: number | null;
    motorcycles: {
      plate_number: string;
      brand: string;
      model_name: string;
      current_odometer: number;
    } | null;
    customers: { full_name: string; phone_number: string } | null;
    mechanic: { full_name: string } | null;
    service_packages: { package_name: string } | null;
    work_order_services: Array<{
      service_fee: number;
      service_catalog: { service_name: string } | null;
    }>;
    work_order_parts: Array<{
      quantity: number;
      unit_price: number;
      status: string;
      spare_parts: { part_name: string; sku: string; unit: string } | null;
    }>;
  } | null;
}

interface PitBoardOrder {
  id: string;
  spk_number: string;
  assigned_pit: string;
  mechanic_id: string | null;
  status: WorkOrderStatus;
  motorcycles: { plate_number: string; brand: string; model_name: string } | null;
  mechanic: { full_name: string } | null;
  service_packages: { package_name: string } | null;
  work_order_services: Array<{ is_completed: boolean }>;
  work_order_parts: Array<{ status: string; spare_parts: { part_name: string } | null }>;
}

interface AdminOverviewResponse {
  serverToday: string;
  kpis: {
    todayRevenue: number;
    todayCompletedUnits: number;
    activeInPit: number;
    readyForCashier: number;
    queuedCount: number;
    pitUtilizationPct: number;
    lowStockCount: number;
    total7DayRevenue: number;
    total7DayUnits: number;
  };
  analytics7Days: AdminAnalyticsData;
  masterData: {
    services: ServiceCatalogItem[];
    parts: SparePartItem[];
    staff: StaffMember[];
  };
  activityLogs: Array<{
    id: string;
    actor_role: string;
    actor_name: string;
    action_type: string;
    summary: string;
    created_at: string;
  }>;
}

export type AdminSection = "analitik" | "kasir" | "jasa" | "part" | "staf" | "log";

function AdminDashboardInner({
  session,
  section,
  onLogout,
}: {
  session: StaffSession;
  section: AdminSection;
  onLogout: () => void;
}) {
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [readyOrders, setReadyOrders] = useState<ReadyCashierOrder[]>([]);
  const [paidToday, setPaidToday] = useState<PaidInvoiceRow[]>([]);
  const [pitOrders, setPitOrders] = useState<PitBoardOrder[]>([]);

  const [payTarget, setPayTarget] = useState<ReadyCashierOrder | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("QRIS");
  const [payDiscount, setPayDiscount] = useState("0");
  const [payBusy, setPayBusy] = useState(false);
  const [printInvoice, setPrintInvoice] = useState<PaidInvoiceRow | null>(null);

  const [serviceModal, setServiceModal] = useState<{
    mode: "create" | "edit";
    item?: ServiceCatalogItem;
  } | null>(null);
  const [srvForm, setSrvForm] = useState({
    service_name: "",
    category: "Servis Berkala",
    service_fee: "50000",
    duration_minutes: "20",
    description: "",
    is_active: true,
  });

  const [partModal, setPartModal] = useState<{
    mode: "create" | "edit";
    item?: SparePartItem;
  } | null>(null);
  const [partForm, setPartForm] = useState({
    sku: "",
    part_name: "",
    category: "Suku Cadang",
    rack_location: "A-09",
    cost_price: "35000",
    selling_price: "55000",
    current_stock: "10",
    minimum_stock: "5",
    unit: "PCS",
    is_active: true,
  });

  const [staffModal, setStaffModal] = useState<{
    mode: "create" | "edit";
    item?: StaffMember;
  } | null>(null);
  const [staffForm, setStaffForm] = useState({
    email: "",
    full_name: "",
    phone_number: "080000000109",
    role: "MECHANIC" as StaffRole,
    assigned_pit: "Pit 4",
    staff_pin: "4004",
    is_active: true,
  });

  const [crudBusy, setCrudBusy] = useState(false);
  const [serviceQuery, setServiceQuery] = useState("");
  const [serviceCategoryFilter, setServiceCategoryFilter] = useState("ALL");
  const [partQuery, setPartQuery] = useState("");
  const [partCategoryFilter, setPartCategoryFilter] = useState("ALL");
  const [logQuery, setLogQuery] = useState("");
  const [logRoleFilter, setLogRoleFilter] = useState("ALL");
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((type: "success" | "error", text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 5000);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [ovRes, cashRes, qRes] = await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/cashier/orders"),
        fetch("/api/advisor/queue"),
      ]);
      if (ovRes.ok) setOverview(await ovRes.json());
      if (cashRes.ok) {
        const cashJson = await cashRes.json();
        setReadyOrders(cashJson.readyOrders ?? []);
        setPaidToday(cashJson.paidToday ?? []);
      }
      if (qRes.ok) {
        const qJson = await qRes.json();
        const active = ((qJson.workOrders ?? []) as PitBoardOrder[]).filter((w) =>
          ["QUEUED", "IN_PROGRESS", "TESTING"].includes(w.status)
        );
        setPitOrders(active.slice(0, 3));
      }
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      void loadAll();
    }, 0);
    return () => window.clearTimeout(t);
  }, [loadAll]);

  const anyModalOpen = Boolean(
    payTarget || printInvoice || serviceModal || partModal || staffModal
  );

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden || anyModalOpen) return;
      void loadAll();
    }, 8000);
    return () => clearInterval(timer);
  }, [anyModalOpen, loadAll]);

  async function handleConfirmPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payTarget) return;
    setPayBusy(true);
    try {
      const res = await fetch("/api/cashier/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workOrderId: payTarget.id,
          cashierId: session.id,
          cashierName: session.fullName,
          paymentMethod: payMethod,
          discountAmount: Number(payDiscount) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal memproses pelunasan.");
        return;
      }
      pushToast("success", `Nota ${json.invoiceNumber} lunas dan siap dicetak.`);
      setPayTarget(null);
      await loadAll();
    } catch {
      pushToast("error", "Gangguan koneksi saat memproses kasir.");
    } finally {
      setPayBusy(false);
    }
  }

  function openCreateService() {
    setSrvForm({
      service_name: "",
      category: "Servis Berkala",
      service_fee: "50000",
      duration_minutes: "20",
      description: "",
      is_active: true,
    });
    setServiceModal({ mode: "create" });
  }

  function openEditService(item: ServiceCatalogItem) {
    setSrvForm({
      service_name: item.service_name,
      category: item.category,
      service_fee: String(item.service_fee),
      duration_minutes: String(item.duration_minutes),
      description: item.description || "",
      is_active: item.is_active,
    });
    setServiceModal({ mode: "edit", item });
  }

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    if (!serviceModal) return;
    setCrudBusy(true);
    try {
      const url =
        serviceModal.mode === "create"
          ? "/api/admin/services"
          : `/api/admin/services/${serviceModal.item?.id}`;
      const res = await fetch(url, {
        method: serviceModal.mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...srvForm,
          service_fee: Number(srvForm.service_fee),
          duration_minutes: Number(srvForm.duration_minutes),
          actorName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menyimpan katalog jasa.");
        return;
      }
      pushToast("success", "Data katalog jasa tersimpan.");
      setServiceModal(null);
      await loadAll();
    } finally {
      setCrudBusy(false);
    }
  }

  async function deleteService(item: ServiceCatalogItem) {
    const res = await fetch(
      `/api/admin/services/${item.id}?actorName=${encodeURIComponent(session.fullName)}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      pushToast("error", json.error || "Jasa tidak dapat dihapus.");
      return;
    }
    pushToast("success", `Jasa "${item.service_name}" dihapus.`);
    await loadAll();
  }

  function openCreatePart() {
    setPartForm({
      sku: "",
      part_name: "",
      category: "Suku Cadang",
      rack_location: "A-09",
      cost_price: "35000",
      selling_price: "55000",
      current_stock: "10",
      minimum_stock: "5",
      unit: "PCS",
      is_active: true,
    });
    setPartModal({ mode: "create" });
  }

  function openEditPart(item: SparePartItem) {
    setPartForm({
      sku: item.sku,
      part_name: item.part_name,
      category: item.category,
      rack_location: item.rack_location,
      cost_price: String(item.cost_price),
      selling_price: String(item.selling_price),
      current_stock: String(item.current_stock),
      minimum_stock: String(item.minimum_stock),
      unit: item.unit,
      is_active: item.is_active,
    });
    setPartModal({ mode: "edit", item });
  }

  async function savePart(e: React.FormEvent) {
    e.preventDefault();
    if (!partModal) return;
    setCrudBusy(true);
    try {
      const url =
        partModal.mode === "create"
          ? "/api/admin/parts"
          : `/api/admin/parts/${partModal.item?.id}`;
      const res = await fetch(url, {
        method: partModal.mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...partForm,
          cost_price: Number(partForm.cost_price),
          selling_price: Number(partForm.selling_price),
          current_stock: Number(partForm.current_stock),
          minimum_stock: Number(partForm.minimum_stock),
          actorName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menyimpan master suku cadang.");
        return;
      }
      pushToast("success", "Data suku cadang tersimpan.");
      setPartModal(null);
      await loadAll();
    } finally {
      setCrudBusy(false);
    }
  }

  async function deletePart(item: SparePartItem) {
    const res = await fetch(
      `/api/admin/parts/${item.id}?actorName=${encodeURIComponent(session.fullName)}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      pushToast("error", json.error || "Suku cadang tidak dapat dihapus.");
      return;
    }
    pushToast("success", `Suku cadang "${item.part_name}" dihapus.`);
    await loadAll();
  }

  function openCreateStaff() {
    setStaffForm({
      email: "",
      full_name: "",
      phone_number: "080000000109",
      role: "MECHANIC",
      assigned_pit: "Pit 4",
      staff_pin: "4004",
      is_active: true,
    });
    setStaffModal({ mode: "create" });
  }

  function openEditStaff(item: StaffMember) {
    setStaffForm({
      email: item.email,
      full_name: item.full_name,
      phone_number: item.phone_number,
      role: item.role,
      assigned_pit: item.assigned_pit || "",
      staff_pin: item.staff_pin || "4001",
      is_active: item.is_active,
    });
    setStaffModal({ mode: "edit", item });
  }

  async function saveStaff(e: React.FormEvent) {
    e.preventDefault();
    if (!staffModal) return;
    setCrudBusy(true);
    try {
      const url =
        staffModal.mode === "create"
          ? "/api/admin/staff"
          : `/api/admin/staff/${staffModal.item?.id}`;
      const res = await fetch(url, {
        method: staffModal.mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...staffForm,
          actorName: session.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        pushToast("error", json.error || "Gagal menyimpan data karyawan.");
        return;
      }
      pushToast("success", "Data karyawan tersimpan.");
      setStaffModal(null);
      await loadAll();
    } finally {
      setCrudBusy(false);
    }
  }

  async function deleteStaff(item: StaffMember) {
    const res = await fetch(
      `/api/admin/staff/${item.id}?currentAdminId=${encodeURIComponent(session.id)}&actorName=${encodeURIComponent(session.fullName)}`,
      { method: "DELETE" }
    );
    const json = await res.json();
    if (!res.ok) {
      pushToast("error", json.error || "Karyawan tidak dapat dihapus.");
      return;
    }
    pushToast("success", `Akun karyawan "${item.full_name}" dihapus.`);
    await loadAll();
  }

  const sidebarItems = [
    {
      id: "analitik",
      group: "Operasional",
      label: "Analitik 7 Hari",
      href: "/admin",
      icon: <BarChart3 className="h-4 w-4" />,
    },
    {
      id: "kasir",
      group: "Operasional",
      label: "Kasir & Tagihan",
      href: "/admin/kasir",
      icon: <Receipt className="h-4 w-4" />,
      count: readyOrders.length,
    },
    {
      id: "log",
      group: "Operasional",
      label: "Log Aktivitas",
      href: "/admin/log",
      icon: <ScrollText className="h-4 w-4" />,
      count: overview?.activityLogs.length ?? "",
    },
    {
      id: "jasa",
      group: "Data Master",
      label: "Katalog Jasa",
      href: "/admin/jasa",
      icon: <Wrench className="h-4 w-4" />,
      count: overview?.masterData.services.length ?? "",
    },
    {
      id: "part",
      group: "Data Master",
      label: "Suku Cadang",
      href: "/admin/suku-cadang",
      icon: <Package className="h-4 w-4" />,
      count: overview?.masterData.parts.length ?? "",
    },
    {
      id: "staf",
      group: "Data Master",
      label: "Karyawan & Pit",
      href: "/admin/karyawan",
      icon: <Users className="h-4 w-4" />,
      count: overview?.masterData.staff.length ?? "",
    },
  ];

  const pageTitleMap: Record<typeof section, string> = {
    analitik: "Analitik operasional 7 hari",
    kasir: "Kasir & pembayaran",
    jasa: "Katalog jasa servis",
    part: "Master suku cadang",
    staf: "Karyawan & pit mekanik",
    log: "Log audit aktivitas",
  };

  function formatActorRoleLabel(raw: string): string {
    const upper = raw.trim().toUpperCase();
    if (upper === "CUSTOMER") return "Pelanggan";
    if (upper === "MECHANIC") return "Mekanik Pit";
    if (upper === "ADVISOR") return "Service Advisor";
    if (upper === "PARTS") return "Gudang Suku Cadang";
    if (upper === "ADMIN") return "Admin & Kasir";
    return raw;
  }

  const sortedPitOrders = [...pitOrders].sort((a, b) =>
    String(a.assigned_pit || "").localeCompare(String(b.assigned_pit || ""))
  );

  const serviceCategories = Array.from(
    new Set((overview?.masterData.services ?? []).map((s) => s.category).filter(Boolean))
  ).sort();
  const filteredServices = (overview?.masterData.services ?? []).filter((s) => {
    if (serviceCategoryFilter !== "ALL" && s.category !== serviceCategoryFilter) return false;
    const q = serviceQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      s.service_name.toLowerCase().includes(q) ||
      formatPartCategoryLabel(s.category).toLowerCase().includes(q)
    );
  });

  const partCategories = Array.from(
    new Set((overview?.masterData.parts ?? []).map((p) => p.category).filter(Boolean))
  ).sort();
  const filteredParts = (overview?.masterData.parts ?? []).filter((p) => {
    if (partCategoryFilter !== "ALL" && p.category !== partCategoryFilter) return false;
    const q = partQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.part_name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.rack_location.toLowerCase().includes(q) ||
      formatPartCategoryLabel(p.category).toLowerCase().includes(q)
    );
  });

  const normalizedLogs = (overview?.activityLogs ?? []).map((log) => ({
    ...log,
    actorRoleLabel: formatActorRoleLabel(log.actor_role),
    cleanSummary: log.summary.replace(/\bRak\s+Rak\s+/gi, "Rak "),
  }));
  const logRoles = Array.from(new Set(normalizedLogs.map((l) => l.actorRoleLabel))).sort();
  const filteredLogs = normalizedLogs.filter((log) => {
    if (logRoleFilter !== "ALL" && log.actorRoleLabel !== logRoleFilter) return false;
    const q = logQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      log.actor_name.toLowerCase().includes(q) ||
      log.actorRoleLabel.toLowerCase().includes(q) ||
      log.cleanSummary.toLowerCase().includes(q)
    );
  });

  return (
    <PortalSidebarShell
      roleLabel="Admin & Kasir"
      divisionLabel="Manajemen"
      userName={session.fullName}
      avatarSrc="/images/login-admin.jpg"
      items={sidebarItems}
      onLogout={onLogout}
    >
      <div className="space-y-6">
        {/* Quiet Top Header Band */}
        <div className="flex flex-col gap-3 border border-[var(--border-hairline)] bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs text-[var(--fg-muted)]">
              Admin & kasir · {session.fullName}
              {overview?.serverToday ? ` · ${formatDateId(overview.serverToday)}` : ""}
            </p>
            <h1 className="mt-1 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
              {pageTitleMap[section]}
            </h1>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {section === "analitik" && readyOrders.length > 0 && (
              <Link
                href="/admin/kasir"
                className="bg-[var(--fg-ink)] px-4 py-2.5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
              >
                Buka meja kasir ({readyOrders.length})
              </Link>
            )}
            {section === "jasa" && (
              <button
                type="button"
                onClick={openCreateService}
                className="bg-[var(--fg-ink)] px-4 py-2.5 text-xs font-medium text-white hover:bg-neutral-800"
              >
                Tambah jasa
              </button>
            )}
            {section === "part" && (
              <button
                type="button"
                onClick={openCreatePart}
                className="bg-[var(--fg-ink)] px-4 py-2.5 text-xs font-medium text-white hover:bg-neutral-800"
              >
                Tambah suku cadang
              </button>
            )}
            {section === "staf" && (
              <button
                type="button"
                onClick={openCreateStaff}
                className="bg-[var(--fg-ink)] px-4 py-2.5 text-xs font-medium text-white hover:bg-neutral-800"
              >
                Tambah karyawan
              </button>
            )}
          </div>
        </div>

        {/* 4 Clean Stat Figures — shown only on Analitik 7 Hari */}
        {section === "analitik" && (
          <div className="grid divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] bg-white sm:grid-cols-2 sm:divide-x lg:grid-cols-4 lg:divide-y-0">
            <div className="p-5">
              <span className="text-xs text-[var(--fg-muted)]">Pendapatan 7 hari</span>
              <p className="tabular-nums mt-1.5 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                {formatRupiah(overview?.kpis.total7DayRevenue ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[var(--status-ready-fg)]">
                {overview?.kpis.total7DayUnits ?? 0} transaksi lunas
              </p>
            </div>
            <div className="p-5">
              <span className="text-xs text-[var(--fg-muted)]">Omzet hari ini</span>
              <p className="tabular-nums mt-1.5 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                {formatRupiah(overview?.kpis.todayRevenue ?? 0)}
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {overview?.kpis.todayCompletedUnits ?? 0} lunas, {readyOrders.length} siap kasir
              </p>
            </div>
            <div className="p-5">
              <span className="text-xs text-[var(--fg-muted)]">Utilisasi pit aktif</span>
              <p className="tabular-nums mt-1.5 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                {overview?.kpis.pitUtilizationPct ?? 0}%
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">
                {overview?.kpis.activeInPit ?? 0} motor di lift, {overview?.kpis.queuedCount ?? 0}{" "}
                antre
              </p>
            </div>
            <div className="p-5">
              <span className="text-xs text-[var(--fg-muted)]">Stok di bawah minimum</span>
              <p className="tabular-nums mt-1.5 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                {overview?.kpis.lowStockCount ?? 0} SKU
              </p>
              <p className="mt-1 text-xs text-[var(--fg-muted)]">Perlu restock gudang</p>
            </div>
          </div>
        )}

        {/* SECTION: ANALITIK 7 HARI + LIVE PIT BOARD + CASHIER PREVIEW */}
        {section === "analitik" && overview && (
          <div className="space-y-6">
            <AdminAnalyticsPanel analytics={overview.analytics7Days} />

            {/* 3-Column Live Pit Bay Board (matching V3 FigCraft!) */}
            {sortedPitOrders.length > 0 && (
              <div className="border border-[var(--border-hairline)] bg-white">
                <div className="border-b border-[var(--border-hairline)] px-6 py-4">
                  <h2 className="text-base font-medium text-[var(--fg-ink)]">
                    Status pit mekanik hari ini
                  </h2>
                </div>
                <div className="grid divide-y divide-[var(--border-hairline)] md:grid-cols-3 md:divide-x md:divide-y-0">
                  {sortedPitOrders.map((wo) => {
                    const doneSop = wo.work_order_services.filter((s) => s.is_completed).length;
                    const totalSop = wo.work_order_services.length;
                    const pendingPart = wo.work_order_parts.find(
                      (p) => p.status === "PENDING_APPROVAL"
                    );
                    const reqPart = wo.work_order_parts.find((p) => p.status === "REQUESTED");
                    const dotColor = pendingPart
                      ? "bg-[var(--accent-brake)]"
                      : reqPart
                        ? "bg-[var(--status-warn-fg)]"
                        : "bg-[var(--status-ready-fg)]";
                    const statusText = pendingPart
                      ? `Menunggu approval ${pendingPart.spare_parts?.part_name || "part"}`
                      : reqPart
                        ? `Antre gudang: ${reqPart.spare_parts?.part_name || "part"}`
                        : WORK_ORDER_STATUS_LABEL[wo.status];

                    return (
                      <div key={wo.id} className="flex flex-col justify-between p-6">
                        <div>
                          <p className="text-xs text-[var(--fg-muted)]">
                            {wo.assigned_pit} · {wo.mechanic?.full_name || "Mekanik"}
                          </p>
                          <div className="mt-3">
                            {wo.motorcycles?.plate_number && (
                              <LicensePlate plate={wo.motorcycles.plate_number} size="sm" />
                            )}
                          </div>
                          <p className="mt-3 text-base font-medium text-[var(--fg-ink)]">
                            {wo.motorcycles?.brand} {wo.motorcycles?.model_name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                            {wo.service_packages?.package_name || "Servis Berkala"} · {doneSop}/
                            {totalSop} SOP
                          </p>
                        </div>

                        <div className="mt-5 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--fg-ink)]">
                          <span className={`h-2 w-2 shrink-0 ${dotColor}`} />
                          <span className="truncate">{statusText}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quick Cashier Preview Strip */}
            {readyOrders.length > 0 && (
              <div className="border border-[var(--border-hairline)] bg-white">
                <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-6 py-4">
                  <h2 className="text-base font-medium text-[var(--fg-ink)]">
                    Siap dibayar di kasir
                  </h2>
                  <Link
                    href="/admin/kasir"
                    className="text-xs font-medium text-[var(--accent-brake)] hover:underline"
                  >
                    Lihat semua ({readyOrders.length})
                  </Link>
                </div>
                <div className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    {readyOrders[0].motorcycles?.plate_number && (
                      <LicensePlate plate={readyOrders[0].motorcycles.plate_number} size="sm" />
                    )}
                    <div>
                      <p className="text-base font-medium text-[var(--fg-ink)]">
                        {readyOrders[0].motorcycles?.brand}{" "}
                        {readyOrders[0].motorcycles?.model_name} ·{" "}
                        {readyOrders[0].customers?.full_name}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                        {readyOrders[0].spk_number} · Jasa{" "}
                        {formatRupiah(readyOrders[0].computedSubtotalServices)} · Suku cadang{" "}
                        {formatRupiah(readyOrders[0].computedSubtotalParts)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-5">
                    <span className="tabular-nums text-2xl font-medium text-[var(--fg-ink)]">
                      {formatRupiah(readyOrders[0].computedGrandTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPayTarget(readyOrders[0]);
                        setPayMethod("QRIS");
                        setPayDiscount("0");
                      }}
                      className="bg-[var(--fg-ink)] px-5 py-2.5 text-xs font-medium text-white hover:bg-neutral-800"
                    >
                      Proses pembayaran
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SECTION: KASIR & PEMBAYARAN */}
        {section === "kasir" && (
          <div className="space-y-6">
            <div className="border border-[var(--border-hairline)] bg-white">
              <div className="border-b border-[var(--border-hairline)] px-6 py-4">
                <h2 className="text-base font-medium text-[var(--fg-ink)]">
                  Antrean pembayaran kasir ({readyOrders.length})
                </h2>
              </div>
              {readyOrders.length === 0 ? (
                <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                  Tidak ada motor yang menunggu pembayaran saat ini.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {readyOrders.map((wo) => (
                    <div
                      key={wo.id}
                      className="flex flex-col gap-4 p-6 lg:flex-row lg:items-center lg:justify-between"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                        {wo.motorcycles?.plate_number && (
                          <LicensePlate plate={wo.motorcycles.plate_number} size="sm" />
                        )}
                        <div>
                          <p className="text-xs text-[var(--fg-muted)]">
                            {wo.spk_number} · {wo.assigned_pit} ({wo.mechanic?.full_name})
                          </p>
                          <p className="mt-1 text-base font-medium text-[var(--fg-ink)]">
                            {wo.motorcycles?.brand} {wo.motorcycles?.model_name} ·{" "}
                            {wo.customers?.full_name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--fg-sec)]">
                            Jasa {formatRupiah(wo.computedSubtotalServices)} · Suku cadang{" "}
                            {formatRupiah(wo.computedSubtotalParts)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-5">
                        <span className="tabular-nums text-2xl font-medium text-[var(--fg-ink)]">
                          {formatRupiah(wo.computedGrandTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setPayTarget(wo);
                            setPayMethod("QRIS");
                            setPayDiscount("0");
                          }}
                          className="bg-[var(--fg-ink)] px-5 py-2.5 text-xs font-medium text-white hover:bg-neutral-800"
                        >
                          Proses pembayaran
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border border-[var(--border-hairline)] bg-white">
              <div className="border-b border-[var(--border-hairline)] px-6 py-4">
                <h2 className="text-base font-medium text-[var(--fg-ink)]">
                  Nota lunas hari ini ({paidToday.length})
                </h2>
              </div>
              {paidToday.length === 0 ? (
                <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                  Belum ada pembayaran lunas hari ini.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-hairline)]">
                  {paidToday.map((inv) => (
                    <div
                      key={inv.id}
                      className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-xs text-[var(--fg-muted)]">
                          {inv.invoice_number} · {PAYMENT_METHOD_LABEL[inv.payment_method]} ·{" "}
                          {formatDateTimeWib(inv.paid_at)}
                        </p>
                        <p className="mt-1 text-sm font-medium text-[var(--fg-ink)]">
                          {inv.work_orders?.motorcycles?.plate_number} ·{" "}
                          {inv.work_orders?.motorcycles?.brand}{" "}
                          {inv.work_orders?.motorcycles?.model_name} (
                          {inv.work_orders?.customers?.full_name})
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="tabular-nums text-base font-medium text-[var(--fg-ink)]">
                          {formatRupiah(inv.grand_total)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPrintInvoice(inv)}
                          className="inline-flex items-center gap-1.5 border border-[var(--border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
                        >
                          <Printer className="h-3.5 w-3.5 text-[var(--fg-sec)]" strokeWidth={1.5} />
                          Cetak nota
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SECTION: KATALOG JASA */}
        {section === "jasa" && overview && (
          <div className="border border-[var(--border-hairline)] bg-white p-6">
            <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={serviceQuery}
                  onChange={(e) => setServiceQuery(e.target.value)}
                  placeholder="Cari nama jasa..."
                  className="h-[40px] w-full border border-[var(--border-strong)] px-3.5 text-sm outline-none focus:border-[var(--fg-ink)] sm:max-w-xs"
                />
                <select
                  value={serviceCategoryFilter}
                  onChange={(e) => setServiceCategoryFilter(e.target.value)}
                  aria-label="Filter kategori jasa"
                  className="h-[40px] border border-[var(--border-strong)] bg-white pl-3.5 pr-8 text-xs font-medium text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
                >
                  <option value="ALL">
                    Semua kategori ({overview.masterData.services.length})
                  </option>
                  {serviceCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatPartCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs text-[var(--fg-muted)]">
                Menampilkan {filteredServices.length} jasa
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--fg-muted)]">
                    <th className="py-2.5 pr-4 font-medium">Nama jasa</th>
                    <th className="px-3 py-2.5 font-medium">Kategori</th>
                    <th className="px-3 py-2.5 text-right font-medium">Tarif</th>
                    <th className="px-3 py-2.5 text-center font-medium">Durasi</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredServices.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-sm text-[var(--fg-muted)]">
                        Tidak ada jasa yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredServices.map((s) => (
                      <tr key={s.id} className="hover:bg-[var(--bg-canvas)]">
                        <td className="py-3 pr-4">
                          <span className="font-medium text-[var(--fg-ink)]">
                            {s.service_name}
                          </span>
                          {!s.is_active && (
                            <span className="ml-2 text-xs text-[var(--accent-brake)]">
                              Nonaktif
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-xs text-[var(--fg-sec)]">
                          {formatPartCategoryLabel(s.category)}
                        </td>
                        <td className="tabular-nums px-3 py-3 text-right font-medium text-[var(--fg-ink)]">
                          {formatRupiah(s.service_fee)}
                        </td>
                        <td className="px-3 py-3 text-center text-xs text-[var(--fg-sec)]">
                          {s.duration_minutes} mnt
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditService(s)}
                              aria-label="Edit jasa"
                              className="border border-[var(--border-hairline)] bg-white p-2 text-[var(--fg-sec)] hover:bg-[var(--bg-raised)]"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteService(s)}
                              aria-label="Hapus jasa"
                              className="border border-red-200 bg-[var(--alert-brake-bg)] p-2 text-[var(--alert-brake-fg)] hover:bg-red-200"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION: MASTER SUKU CADANG */}
        {section === "part" && overview && (
          <div className="border border-[var(--border-hairline)] bg-white p-6">
            <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={partQuery}
                  onChange={(e) => setPartQuery(e.target.value)}
                  placeholder="Cari nama part, SKU, atau rak..."
                  className="h-[40px] w-full border border-[var(--border-strong)] px-3.5 text-sm outline-none focus:border-[var(--fg-ink)] sm:max-w-xs"
                />
                <select
                  value={partCategoryFilter}
                  onChange={(e) => setPartCategoryFilter(e.target.value)}
                  aria-label="Filter kategori suku cadang"
                  className="h-[40px] border border-[var(--border-strong)] bg-white pl-3.5 pr-8 text-xs font-medium text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
                >
                  <option value="ALL">
                    Semua kategori ({overview.masterData.parts.length})
                  </option>
                  {partCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatPartCategoryLabel(cat)}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs text-[var(--fg-muted)]">
                Menampilkan {filteredParts.length} SKU
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--fg-muted)]">
                    <th className="py-2.5 pr-4 font-medium">Suku cadang</th>
                    <th className="px-3 py-2.5 font-medium">Rak</th>
                    <th className="px-3 py-2.5 text-center font-medium">Stok / min</th>
                    <th className="px-3 py-2.5 text-right font-medium">Harga beli</th>
                    <th className="px-3 py-2.5 text-right font-medium">Harga jual</th>
                    <th className="py-2.5 pl-3 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {filteredParts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-sm text-[var(--fg-muted)]">
                        Tidak ada suku cadang yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    filteredParts.map((p) => {
                      const isCritical = Number(p.current_stock) <= Number(p.minimum_stock);
                      return (
                        <tr key={p.id} className="hover:bg-[var(--bg-canvas)]">
                          <td className="py-3 pr-4">
                            <p className="font-medium text-[var(--fg-ink)]">{p.part_name}</p>
                            <p className="text-xs text-[var(--fg-muted)]">
                              {p.sku} · {formatPartCategoryLabel(p.category)}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-xs font-medium text-[var(--fg-ink)]">
                            {formatRackLabel(p.rack_location)}
                          </td>
                          <td className="tabular-nums px-3 py-3 text-center text-xs">
                            <span
                              className={
                                isCritical
                                  ? "font-medium text-[var(--accent-brake)]"
                                  : "font-medium text-[var(--fg-ink)]"
                              }
                            >
                              {p.current_stock} {p.unit}
                            </span>
                            <span className="ml-1 text-[var(--fg-muted)]">
                              / min {p.minimum_stock}
                            </span>
                            {isCritical && (
                              <span className="ml-1.5 text-[11px] font-medium text-[var(--accent-brake)]">
                                Kritis
                              </span>
                            )}
                          </td>
                          <td className="tabular-nums px-3 py-3 text-right text-xs text-[var(--fg-sec)]">
                            {formatRupiah(p.cost_price)}
                          </td>
                          <td className="tabular-nums px-3 py-3 text-right font-medium text-[var(--fg-ink)]">
                            {formatRupiah(p.selling_price)}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditPart(p)}
                                aria-label="Edit part"
                                className="border border-[var(--border-hairline)] bg-white p-2 text-[var(--fg-sec)] hover:bg-[var(--bg-raised)]"
                              >
                                <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                              <button
                                type="button"
                                onClick={() => deletePart(p)}
                                aria-label="Hapus part"
                                className="border border-red-200 bg-[var(--alert-brake-bg)] p-2 text-[var(--alert-brake-fg)] hover:bg-red-200"
                              >
                                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SECTION: KARYAWAN & PIT */}
        {section === "staf" && overview && (
          <div className="overflow-x-auto border border-[var(--border-hairline)] bg-white p-6">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-xs text-[var(--fg-muted)]">
                  <th className="py-2.5 pr-4 font-medium">Nama & email</th>
                  <th className="px-3 py-2.5 font-medium">Divisi</th>
                  <th className="px-3 py-2.5 font-medium">Penugasan</th>
                  <th className="px-3 py-2.5 font-medium">Kontak</th>
                  <th className="py-2.5 pl-3 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {overview.masterData.staff.map((st) => {
                  const isSelf = st.id === session.id;
                  const assignmentLabel =
                    st.role === "PARTS" &&
                    (!st.assigned_pit || st.assigned_pit === "Gudang Suku Cadang")
                      ? "Inventori & Rak"
                      : st.assigned_pit || "Non-pit";
                  return (
                    <tr key={st.id} className="hover:bg-[var(--bg-canvas)]">
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[var(--fg-ink)]">
                          {st.full_name}
                          {isSelf && (
                            <span className="ml-2 text-xs font-normal text-[var(--fg-muted)]">
                              (Anda)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[var(--fg-muted)]">{st.email}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--fg-ink)]">
                        {ROLE_LABEL_ID[st.role]}
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--fg-sec)]">
                        {assignmentLabel}
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--fg-sec)]">{st.phone_number}</td>
                      <td className="py-3 pl-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditStaff(st)}
                            aria-label="Edit karyawan"
                            className="border border-[var(--border-hairline)] bg-white p-2 text-[var(--fg-sec)] hover:bg-[var(--bg-raised)]"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={
                              isSelf
                                ? "Akun yang sedang aktif tidak dapat dihapus"
                                : "Hapus karyawan"
                            }
                            onClick={() => deleteStaff(st)}
                            aria-label="Hapus karyawan"
                            className="border border-red-200 bg-[var(--alert-brake-bg)] p-2 text-[var(--alert-brake-fg)] hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-[var(--alert-brake-bg)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* SECTION: LOG AKTIVITAS */}
        {section === "log" && overview && (
          <div className="border border-[var(--border-hairline)] bg-white">
            <div className="flex flex-col gap-2.5 border-b border-[var(--border-hairline)] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={logQuery}
                  onChange={(e) => setLogQuery(e.target.value)}
                  placeholder="Cari aktivitas, SPK, atau nama petugas..."
                  className="h-[40px] w-full border border-[var(--border-strong)] px-3.5 text-sm outline-none focus:border-[var(--fg-ink)] sm:max-w-xs"
                />
                <select
                  value={logRoleFilter}
                  onChange={(e) => setLogRoleFilter(e.target.value)}
                  aria-label="Filter peran log aktivitas"
                  className="h-[40px] border border-[var(--border-strong)] bg-white pl-3.5 pr-8 text-xs font-medium text-[var(--fg-ink)] outline-none focus:border-[var(--fg-ink)]"
                >
                  <option value="ALL">Semua peran ({normalizedLogs.length})</option>
                  {logRoles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </div>
              <span className="text-xs text-[var(--fg-muted)]">
                Menampilkan {filteredLogs.length} catatan
              </span>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {filteredLogs.length === 0 ? (
                <p className="p-8 text-center text-sm text-[var(--fg-muted)]">
                  Tidak ada catatan aktivitas yang cocok dengan filter.
                </p>
              ) : (
                filteredLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col gap-1 px-6 py-3.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <span className="font-medium text-[var(--fg-muted)]">
                        {log.actorRoleLabel}
                      </span>
                      <span className="mx-2 text-[var(--border-strong)]">·</span>
                      <span className="font-medium text-[var(--fg-ink)]">{log.actor_name}: </span>
                      <span className="text-[var(--fg-sec)]">{log.cleanSummary}</span>
                    </div>
                    <span className="shrink-0 text-[11px] text-[var(--fg-muted)]">
                      {formatDateTimeWib(log.created_at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {/* Cashier Payment Modal */}
      <ModalFrame
        open={Boolean(payTarget)}
        title="Proses pelunasan kasir"
        subtitle={
          payTarget
            ? `${payTarget.spk_number} · ${payTarget.motorcycles?.plate_number} · ${payTarget.customers?.full_name}`
            : ""
        }
        onClose={() => setPayTarget(null)}
      >
        {payTarget && (
          <form onSubmit={handleConfirmPayment} className="space-y-4">
            <div className="space-y-2 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-[var(--fg-sec)]">Subtotal jasa servis</span>
                <span className="tabular-nums font-medium">
                  {formatRupiah(payTarget.computedSubtotalServices)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[var(--fg-sec)]">Subtotal suku cadang</span>
                <span className="tabular-nums font-medium">
                  {formatRupiah(payTarget.computedSubtotalParts)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[var(--border-hairline)] pt-2 text-base font-medium text-[var(--fg-ink)]">
                <span>Total bayar</span>
                <span className="tabular-nums">
                  {formatRupiah(
                    Math.max(0, payTarget.computedGrandTotal - (Number(payDiscount) || 0))
                  )}
                </span>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Metode pembayaran
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(["QRIS", "CASH", "DEBIT_TRANSFER"] as PaymentMethod[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPayMethod(m)}
                    className={`border py-2.5 text-xs font-medium transition-colors ${
                      payMethod === m
                        ? "border-[var(--fg-ink)] bg-[var(--fg-ink)] text-white"
                        : "border-[var(--border-strong)] bg-white text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
                    }`}
                  >
                    {PAYMENT_METHOD_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                Diskon member (Rp)
              </label>
              <input
                type="number"
                min={0}
                value={payDiscount}
                onChange={(e) => setPayDiscount(e.target.value)}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
              />
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[var(--border-hairline)] pt-4">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="border border-[var(--border-strong)] bg-white px-4 py-2.5 text-xs font-medium text-[var(--fg-ink)]"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={payBusy}
                className="bg-[var(--status-ready-fg)] px-5 py-2.5 text-xs font-medium text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {payBusy ? "Memproses..." : "Tandai lunas & terbitkan nota"}
              </button>
            </div>
          </form>
        )}
      </ModalFrame>

      {/* Print QR Nota Dinas Modal */}
      <PrintSheetModal
        open={Boolean(printInvoice)}
        title="Pratinjau nota dinas & kuitansi servis"
        subtitle="Bukti pelunasan resmi BengkelPro lengkap dengan QR verifikasi garansi 14 hari"
        onClose={() => setPrintInvoice(null)}
      >
        {printInvoice && (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[var(--fg-ink)] pb-4">
              <div>
                <p className="text-xs text-[var(--fg-muted)]">
                  BengkelPro Ops · Nota Dinas & Kuitansi
                </p>
                <h3 className="mt-1 text-2xl font-medium text-[var(--fg-ink)]">
                  {printInvoice.invoice_number}
                </h3>
                <p className="mt-1 text-xs text-[var(--fg-sec)]">
                  Lunas: {formatDateTimeWib(printInvoice.paid_at)} ·{" "}
                  {PAYMENT_METHOD_LABEL[printInvoice.payment_method]}
                </p>
              </div>
              <div className="border border-[var(--border-hairline)] bg-white p-2">
                <QRCodeSVG
                  value={`BENGKELPRO:INV:${printInvoice.invoice_number}:${printInvoice.grand_total}`}
                  size={84}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4 text-xs">
              <div>
                <span className="block text-[var(--fg-muted)]">Pelanggan & kendaraan</span>
                <p className="mt-0.5 text-sm font-medium text-[var(--fg-ink)]">
                  {printInvoice.work_orders?.customers?.full_name}
                </p>
                <p className="text-[var(--fg-sec)]">
                  {printInvoice.work_orders?.motorcycles?.plate_number} ·{" "}
                  {printInvoice.work_orders?.motorcycles?.brand}{" "}
                  {printInvoice.work_orders?.motorcycles?.model_name}
                </p>
              </div>
              <div>
                <span className="block text-[var(--fg-muted)]">Referensi SPK</span>
                <p className="mt-0.5 text-sm font-medium text-[var(--fg-ink)]">
                  {printInvoice.work_orders?.spk_number} ({printInvoice.work_orders?.assigned_pit})
                </p>
                <p className="text-[var(--fg-sec)]">
                  Mekanik: {printInvoice.work_orders?.mechanic?.full_name} · Kasir:{" "}
                  {printInvoice.cashier?.full_name || session.fullName}
                </p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between border-b border-[var(--border-hairline)] py-2 font-medium">
                <span>
                  Jasa servis (
                  {printInvoice.work_orders?.service_packages?.package_name || "Servis Berkala"})
                </span>
                <span className="tabular-nums">{formatRupiah(printInvoice.subtotal_services)}</span>
              </div>
              {(printInvoice.work_orders?.work_order_parts ?? [])
                .filter((p) => p.status === "ISSUED")
                .map((p, idx) => (
                  <div
                    key={idx}
                    className="flex justify-between border-b border-[var(--border-hairline)] py-1.5"
                  >
                    <span>
                      {p.spare_parts?.part_name} ({p.quantity} {p.spare_parts?.unit || "pcs"})
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatRupiah(p.unit_price * p.quantity)}
                    </span>
                  </div>
                ))}
              {printInvoice.discount_amount > 0 && (
                <div className="flex justify-between py-1 text-[var(--status-ready-fg)]">
                  <span>Diskon member</span>
                  <span className="tabular-nums">-{formatRupiah(printInvoice.discount_amount)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-[var(--fg-ink)] pt-3 text-base font-medium text-[var(--fg-ink)]">
                <span>Total lunas</span>
                <span className="tabular-nums">{formatRupiah(printInvoice.grand_total)}</span>
              </div>
            </div>

            <p className="border-t border-[var(--border-hairline)] pt-4 text-xs text-[var(--fg-sec)]">
              Garansi pengerjaan 14 hari. Rekomendasi servis berikutnya pada odometer{" "}
              <span className="font-medium text-[var(--fg-ink)]">
                {formatNumberId(
                  printInvoice.work_orders?.next_service_km_target ||
                    (printInvoice.work_orders?.motorcycles?.current_odometer || 0) + 2500
                )}{" "}
                km
              </span>
              .
            </p>
          </div>
        )}
      </PrintSheetModal>

      {/* CRUD Service Modal */}
      <ModalFrame
        open={Boolean(serviceModal)}
        title={serviceModal?.mode === "create" ? "Tambah katalog jasa" : "Edit katalog jasa"}
        onClose={() => setServiceModal(null)}
      >
        <form onSubmit={saveService} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-[var(--fg-sec)]">Nama jasa</label>
            <input
              required
              value={srvForm.service_name}
              onChange={(e) => setSrvForm((f) => ({ ...f, service_name: e.target.value }))}
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Kategori</label>
              <input
                required
                value={srvForm.category}
                onChange={(e) => setSrvForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Tarif (Rp)</label>
              <input
                type="number"
                required
                value={srvForm.service_fee}
                onChange={(e) => setSrvForm((f) => ({ ...f, service_fee: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Durasi (mnt)</label>
              <input
                type="number"
                required
                value={srvForm.duration_minutes}
                onChange={(e) => setSrvForm((f) => ({ ...f, duration_minutes: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setServiceModal(null)}
              className="border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={crudBusy}
              className="bg-[var(--fg-ink)] px-5 py-2 text-xs font-medium text-white"
            >
              {crudBusy ? "Menyimpan..." : "Simpan jasa"}
            </button>
          </div>
        </form>
      </ModalFrame>

      {/* CRUD Part Modal */}
      <ModalFrame
        open={Boolean(partModal)}
        title={partModal?.mode === "create" ? "Tambah master suku cadang" : "Edit suku cadang"}
        onClose={() => setPartModal(null)}
      >
        <form onSubmit={savePart} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">SKU</label>
              <input
                required
                value={partForm.sku}
                onChange={(e) => setPartForm((f) => ({ ...f, sku: e.target.value.toUpperCase() }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm uppercase outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Lokasi rak</label>
              <input
                required
                value={partForm.rack_location}
                onChange={(e) => setPartForm((f) => ({ ...f, rack_location: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--fg-sec)]">Nama suku cadang</label>
            <input
              required
              value={partForm.part_name}
              onChange={(e) => setPartForm((f) => ({ ...f, part_name: e.target.value }))}
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Harga beli</label>
              <input
                type="number"
                required
                value={partForm.cost_price}
                onChange={(e) => setPartForm((f) => ({ ...f, cost_price: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Harga jual</label>
              <input
                type="number"
                required
                value={partForm.selling_price}
                onChange={(e) => setPartForm((f) => ({ ...f, selling_price: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Stok fisik</label>
              <input
                type="number"
                required
                value={partForm.current_stock}
                onChange={(e) => setPartForm((f) => ({ ...f, current_stock: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Stok minimum</label>
              <input
                type="number"
                required
                value={partForm.minimum_stock}
                onChange={(e) => setPartForm((f) => ({ ...f, minimum_stock: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setPartModal(null)}
              className="border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={crudBusy}
              className="bg-[var(--fg-ink)] px-5 py-2 text-xs font-medium text-white"
            >
              {crudBusy ? "Menyimpan..." : "Simpan suku cadang"}
            </button>
          </div>
        </form>
      </ModalFrame>

      {/* CRUD Staff Modal */}
      <ModalFrame
        open={Boolean(staffModal)}
        title={staffModal?.mode === "create" ? "Tambah karyawan bengkel" : "Edit karyawan"}
        onClose={() => setStaffModal(null)}
      >
        <form onSubmit={saveStaff} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Nama lengkap</label>
              <input
                required
                value={staffForm.full_name}
                onChange={(e) => setStaffForm((f) => ({ ...f, full_name: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Email staf</label>
              <input
                type="email"
                required
                disabled={staffModal?.mode === "edit"}
                value={staffForm.email}
                onChange={(e) => setStaffForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none disabled:bg-[var(--bg-raised)]"
              />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Divisi</label>
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm((f) => ({ ...f, role: e.target.value as StaffRole }))}
                className="w-full border border-[var(--border-strong)] bg-white px-3 py-2.5 text-sm outline-none"
              >
                <option value="ADVISOR">Service Advisor</option>
                <option value="MECHANIC">Mekanik Pit</option>
                <option value="PARTS">Gudang Suku Cadang</option>
                <option value="ADMIN">Admin & Kasir</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">Pit / area kerja</label>
              <input
                value={staffForm.assigned_pit}
                onChange={(e) => setStaffForm((f) => ({ ...f, assigned_pit: e.target.value }))}
                placeholder="Pit 4"
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--fg-sec)]">PIN 4 digit</label>
              <input
                required
                maxLength={4}
                value={staffForm.staff_pin}
                onChange={(e) =>
                  setStaffForm((f) => ({
                    ...f,
                    staff_pin: e.target.value.replace(/\D/g, "").slice(0, 4),
                  }))
                }
                className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[var(--fg-sec)]">
              Nomor kontak (format aman 0800...)
            </label>
            <input
              required
              value={staffForm.phone_number}
              onChange={(e) => setStaffForm((f) => ({ ...f, phone_number: e.target.value }))}
              className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setStaffModal(null)}
              className="border border-[var(--border-strong)] px-4 py-2 text-xs font-medium"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={crudBusy}
              className="bg-[var(--fg-ink)] px-5 py-2 text-xs font-medium text-white"
            >
              {crudBusy ? "Menyimpan..." : "Simpan karyawan"}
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

export function AdminDashboardClient({
  section = "analitik",
}: {
  section?: AdminSection;
}) {
  const [session, setSession] = useState<StaffSession | null>(null);

  if (!session) {
    return (
      <StaffGate
        requiredRole="ADMIN"
        title="Dashboard Admin & Kasir"
        description="Pantau pendapatan bengkel, evaluasi produktivitas pit dan komisi mekanik 7 hari, proses pelunasan kasir ber-QR, serta kelola master data jasa dan suku cadang."
        heroImage="/images/login-admin.jpg"
        heroImageAlt="Manajer Operasional BengkelPro meninjau laporan performa bengkel"
        heroCaption="Kontrol keuangan dan billing transparan tanpa selisih antara pit dan gudang."
        demoAccounts={[
          {
            label: "Siti Rahmawati",
            subtitle: "Manajer Operasional & Kasir",
            email: "admin@bengkelpro.id",
            pin: "9001",
          },
        ]}
        onAuthenticated={setSession}
      />
    );
  }

  return (
    <AdminDashboardInner
      session={session}
      section={section}
      onLogout={() => {
        clearStaffSession("ADMIN");
        setSession(null);
      }}
    />
  );
}
