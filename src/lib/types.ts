export type StaffRole = "ADVISOR" | "MECHANIC" | "PARTS" | "ADMIN";

export type WorkOrderStatus =
  | "QUEUED"
  | "IN_PROGRESS"
  | "TESTING"
  | "READY_FOR_PICKUP"
  | "COMPLETED"
  | "CANCELLED";

export type PartRequestStatus =
  | "PENDING_APPROVAL"
  | "APPROVED"
  | "REJECTED"
  | "REQUESTED"
  | "ISSUED";

export type InspectionCondition =
  | "GOOD"
  | "ATTENTION_NEEDED"
  | "CRITICAL_DAMAGE";

export type PaymentMethod = "QRIS" | "CASH" | "DEBIT_TRANSFER";

export interface StaffSession {
  id: string;
  email: string;
  fullName: string;
  phoneNumber: string;
  role: StaffRole;
  assignedPit: string | null;
}

export interface CustomerSession {
  customerId: string;
  customerName: string;
  phoneNumber: string;
  motorcycleId: string;
  plateNumber: string;
  brand: string;
  modelName: string;
}

export interface ServicePackageItem {
  id: string;
  package_name: string;
  category: string;
  base_price: number;
  estimated_duration_minutes: number;
  description: string | null;
  is_active: boolean;
}

export interface ServiceCatalogItem {
  id: string;
  service_name: string;
  category: string;
  service_fee: number;
  duration_minutes: number;
  description: string | null;
  is_active: boolean;
}

export interface SparePartItem {
  id: string;
  sku: string;
  part_name: string;
  category: string;
  rack_location: string;
  cost_price: number;
  selling_price: number;
  current_stock: number;
  minimum_stock: number;
  unit: string;
  photo_url?: string | null;
  is_active: boolean;
}

export interface StaffMember {
  id: string;
  email: string;
  full_name: string;
  phone_number: string;
  role: StaffRole;
  assigned_pit: string | null;
  staff_pin?: string;
  is_active: boolean;
}

export const ROLE_LABEL_ID: Record<StaffRole, string> = {
  ADVISOR: "Service Advisor",
  MECHANIC: "Mekanik Pit",
  PARTS: "Gudang Suku Cadang",
  ADMIN: "Admin & Kasir",
};

export const WORK_ORDER_STATUS_LABEL: Record<WorkOrderStatus, string> = {
  QUEUED: "Menunggu Antrean",
  IN_PROGRESS: "Pengerjaan Pit",
  TESTING: "Uji Jalan & Cuci",
  READY_FOR_PICKUP: "Siap Diambil",
  COMPLETED: "Selesai & Lunas",
  CANCELLED: "Dibatalkan",
};

export const PART_STATUS_LABEL: Record<PartRequestStatus, string> = {
  PENDING_APPROVAL: "Menunggu Persetujuan Pelanggan",
  APPROVED: "Disetujui Pelanggan",
  REJECTED: "Ditolak Pelanggan",
  REQUESTED: "Antrean Gudang",
  ISSUED: "Sudah Diserahkan ke Pit",
};

export const INSPECTION_CONDITION_LABEL: Record<InspectionCondition, string> = {
  GOOD: "Kondisi Baik",
  ATTENTION_NEEDED: "Perlu Perhatian",
  CRITICAL_DAMAGE: "Rusak / Wajib Ganti",
};

export const PART_CATEGORY_LABEL: Record<string, string> = {
  OLI_CAIRAN: "Oli & Cairan",
  CVT_TRANSMISI: "Transmisi & CVT",
  REM_RODA: "Rem & Roda",
  MESIN_FILTER: "Mesin & Filter",
  KELISTRIKAN: "Kelistrikan",
  BERKALA: "Servis Berkala",
  PERBAIKAN_BERAT: "Perbaikan Berat",
};

export function formatPartCategoryLabel(category: string | null | undefined): string {
  if (!category) return "Lainnya";
  const key = category.trim().toUpperCase();
  if (PART_CATEGORY_LABEL[key]) return PART_CATEGORY_LABEL[key];
  return category
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  QRIS: "QRIS Instan",
  CASH: "Tunai Kasir",
  DEBIT_TRANSFER: "Transfer / Kartu Debit",
};

export const INSPECTION_POINTS = [
  { key: "tire_wheel", label: "Ban & Tekanan Roda" },
  { key: "brakes", label: "Sistem Pengereman" },
  { key: "electrical_battery", label: "Kelistrikan & Tegangan Aki" },
  { key: "lighting", label: "Lampu Utama & Sein" },
  { key: "engine_oil", label: "Kondisi Oli Mesin" },
  { key: "transmission_oil", label: "Oli Gardan / Transmisi" },
  { key: "air_filter", label: "Filter Udara" },
  { key: "cvt_chain", label: "Transmisi CVT / Rantai" },
  { key: "suspension", label: "Suspensi Depan & Belakang" },
] as const;

export function formatRupiah(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(n) ? n : 0);
}

export function formatNumberId(value: number | null | undefined): string {
  const n = Number(value ?? 0);
  return new Intl.NumberFormat("id-ID").format(Number.isFinite(n) ? n : 0);
}

export function formatDateId(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeWib(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
  return `${datePart}, ${timePart} WIB`;
}

export function formatWibTime(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d)} WIB`;
}

export function getJakartaDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function normalizePlate(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, " ");
}

export function getJakartaDayStartIso(dateStr?: string): string {
  const day = dateStr || getJakartaDateString();
  return `${day}T00:00:00+07:00`;
}

export function getJakartaDayEndIso(dateStr?: string): string {
  const day = dateStr || getJakartaDateString();
  return `${day}T23:59:59+07:00`;
}

export function formatWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  const intl = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  const base = `https://wa.me/${intl}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

const CATEGORY_LABEL_MAP: Record<string, string> = {
  BERKALA: "Servis Berkala",
  CVT_TRANSMISI: "CVT & Transmisi",
  PERBAIKAN_BERAT: "Perbaikan Berat",
  SERVIS_LENGKAP: "Servis Lengkap",
};

export function formatCategoryLabel(raw: string | null | undefined): string {
  if (!raw) return "Servis Berkala";
  const key = raw.trim().toUpperCase();
  return CATEGORY_LABEL_MAP[key] || raw;
}

export function formatRackLabel(raw: string | null | undefined): string {
  if (!raw) return "-";
  const trimmed = raw.trim();
  return /^rak\s+/i.test(trimmed) ? trimmed : `Rak ${trimmed}`;
}

export const WORK_ORDER_STEPS = [
  { key: "QUEUED", label: "Menunggu Antrean" },
  { key: "INSPECTION", label: "Inspeksi Fisik" },
  { key: "IN_PROGRESS", label: "Pengerjaan Pit" },
  { key: "PARTS", label: "Suku Cadang" },
  { key: "TESTING", label: "Uji Jalan & Cuci" },
  { key: "READY", label: "Siap Diambil" },
] as const;

export function getStepperIndex(
  status: WorkOrderStatus,
  hasInspection: boolean,
  hasPendingOrRequestedPart: boolean
): number {
  if (status === "COMPLETED" || status === "READY_FOR_PICKUP") return 5;
  if (status === "TESTING") return 4;
  if (status === "IN_PROGRESS") {
    return hasPendingOrRequestedPart ? 3 : 2;
  }
  if (status === "QUEUED") {
    return hasInspection ? 1 : 0;
  }
  return 0;
}
