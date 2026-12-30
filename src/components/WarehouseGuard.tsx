"use client";

import { useState, type ReactNode } from "react";
import { BarChart3, Boxes, PackageCheck } from "lucide-react";
import { PortalSidebarShell } from "@/components/PortalSidebarShell";
import { clearStaffSession, StaffGate } from "@/components/StaffGate";
import { StaffSession } from "@/lib/types";

const WAREHOUSE_ITEMS = [
  {
    id: "analitik",
    group: "Inventori",
    label: "Dashboard Stok",
    href: "/gudang",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    id: "katalog",
    group: "Inventori",
    label: "Stok Barang",
    href: "/gudang/katalog",
    icon: <Boxes className="h-4 w-4" />,
  },
  {
    id: "queue",
    group: "Operasional Gudang",
    label: "Antrean Pengeluaran",
    href: "/gudang/antrean",
    icon: <PackageCheck className="h-4 w-4" />,
  },
];

export function WarehouseGuard({
  children,
}: {
  children: (session: StaffSession) => ReactNode;
}) {
  const [session, setSession] = useState<StaffSession | null>(null);

  if (!session) {
    return (
      <StaffGate
        requiredRole="PARTS"
        title="Manajemen gudang suku cadang"
        description="Pantau permintaan suku cadang dari seluruh pit yang sudah disetujui pelanggan, serahkan barang sesuai kode rak dengan pemotongan stok otomatis, dan awasi stok kritis."
        heroImage="/images/login-warehouse.jpg"
        heroImageAlt="Staf gudang BengkelPro memeriksa stok suku cadang pada rak tertata"
        heroCaption="Akurasi stok 100% berkat validasi serah-terima sebelum mekanik menutup SPK."
        demoAccounts={[
          {
            label: "Hendra Wijaya",
            subtitle: "Penanggung Jawab Gudang Suku Cadang",
            email: "gudang@bengkelpro.id",
            pin: "3001",
          },
        ]}
        onAuthenticated={setSession}
      />
    );
  }

  return (
    <PortalSidebarShell
      roleLabel="Gudang"
      divisionLabel="Inventori & Rak"
      userName={session.fullName}
      avatarSrc="/images/login-warehouse.jpg"
      items={WAREHOUSE_ITEMS}
      onLogout={() => {
        clearStaffSession("PARTS");
        setSession(null);
      }}
    >
      {children(session)}
    </PortalSidebarShell>
  );
}
