import { ServiceCatalogItem, ServicePackageItem } from "@/lib/types";

/**
 * Maps one or more selected service packages to the exact SOP checklist items
 * in `service_catalog` that the pit mechanic must execute.
 * Uses package IDs when matching default BengkelPro packages and falls back to
 * category + name matching for any newly added packages.
 */
const PACKAGE_TO_SERVICE_IDS: Record<string, string[]> = {
  // Servis Ringan Berkala
  "20000000-0000-0000-0000-000000000301": [
    "20000000-0000-0000-0000-000000000401", // Kuras & Ganti Oli Mesin
    "20000000-0000-0000-0000-000000000405", // Cek Busi, Filter Udara & Tegangan Aki
    "20000000-0000-0000-0000-000000000404", // Pengecekan & Setel Rem Depan-Belakang
  ],
  // Servis Lengkap Injeksi
  "20000000-0000-0000-0000-000000000302": [
    "20000000-0000-0000-0000-000000000401", // Kuras & Ganti Oli Mesin
    "20000000-0000-0000-0000-000000000402", // Pembersihan Throttle Body & Injektor
    "20000000-0000-0000-0000-000000000405", // Cek Busi, Filter Udara & Tegangan Aki
    "20000000-0000-0000-0000-000000000404", // Pengecekan & Setel Rem Depan-Belakang
  ],
  // Perawatan CVT Premium
  "20000000-0000-0000-0000-000000000303": [
    "20000000-0000-0000-0000-000000000403", // Bongkar & Bersihkan CVT Lengkap
    "20000000-0000-0000-0000-000000000404", // Pengecekan & Setel Rem Depan-Belakang
  ],
  // Servis Besar & Ruang Bakar
  "20000000-0000-0000-0000-000000000304": [
    "20000000-0000-0000-0000-000000000408", // Pembersihan Ruang Bakar (Carbon Cleaner)
    "20000000-0000-0000-0000-000000000406", // Setel Celah Klep & Top Mesin
    "20000000-0000-0000-0000-000000000402", // Pembersihan Throttle Body & Injektor
    "20000000-0000-0000-0000-000000000407", // Kuras Minyak Rem & Bleeding Kaliper
    "20000000-0000-0000-0000-000000000401", // Kuras & Ganti Oli Mesin
  ],
};

export function resolveSopServiceIdsForPackages(
  packageIds: string[],
  packages: Pick<ServicePackageItem, "id" | "package_name" | "category">[],
  catalog: Pick<ServiceCatalogItem, "id" | "service_name" | "category">[]
): string[] {
  const catalogIdSet = new Set(catalog.map((c) => c.id));
  const result = new Set<string>();

  for (const pkgId of packageIds) {
    if (!pkgId) continue;
    const mapped = PACKAGE_TO_SERVICE_IDS[pkgId];
    if (mapped) {
      for (const sid of mapped) {
        if (catalogIdSet.has(sid)) result.add(sid);
      }
      continue;
    }

    const pkg = packages.find((p) => p.id === pkgId);
    if (!pkg) continue;
    const lowerName = pkg.package_name.toLowerCase();
    for (const item of catalog) {
      if (
        item.category === pkg.category ||
        (lowerName.includes("cvt") && item.category === "CVT_TRANSMISI") ||
        (lowerName.includes("injeksi") && item.service_name.toLowerCase().includes("injektor")) ||
        (lowerName.includes("besar") && item.category === "PERBAIKAN_BERAT")
      ) {
        result.add(item.id);
      }
    }
  }

  if (result.size === 0 && catalog.length > 0) {
    for (const item of catalog.slice(0, 3)) {
      result.add(item.id);
    }
  }

  return Array.from(result);
}
