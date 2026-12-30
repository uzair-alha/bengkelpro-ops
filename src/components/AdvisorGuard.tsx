"use client";

import { useState, type ReactNode } from "react";
import { CalendarClock, ClipboardCheck, ClipboardList, History } from "lucide-react";
import { PortalSidebarShell } from "@/components/PortalSidebarShell";
import { clearStaffSession, StaffGate } from "@/components/StaffGate";
import { StaffSession } from "@/lib/types";

const ADVISOR_ITEMS = [
  {
    id: "booking",
    group: "Penerimaan",
    label: "Booking Online",
    href: "/advisor",
    icon: <CalendarClock className="h-4 w-4" />,
  },
  {
    id: "spk",
    group: "Penerimaan",
    label: "Antrean SPK",
    href: "/advisor/spk",
    icon: <ClipboardList className="h-4 w-4" />,
  },
  {
    id: "inspeksi",
    group: "Pemeriksaan",
    label: "Inspeksi 9 Titik",
    href: "/advisor/inspeksi",
    icon: <ClipboardCheck className="h-4 w-4" />,
  },
  {
    id: "riwayat-inspeksi",
    group: "Pemeriksaan",
    label: "Riwayat Inspeksi",
    href: "/advisor/riwayat-inspeksi",
    icon: <History className="h-4 w-4" />,
  },
];

export function AdvisorGuard({
  children,
}: {
  children: (session: StaffSession) => ReactNode;
}) {
  const [session, setSession] = useState<StaffSession | null>(null);

  if (!session) {
    return (
      <StaffGate
        requiredRole="ADVISOR"
        title="Meja kerja Service Advisor"
        description="Catat kedatangan motor, lakukan inspeksi fisik 9 titik terdokumentasi, terbitkan SPK ber-QR, dan atur distribusi pit mekanik."
        heroImage="/images/login-advisor.jpg"
        heroImageAlt="Service Advisor BengkelPro memeriksa sepeda motor pelanggan"
        heroCaption="Penerimaan motor terstruktur mencegah sengketa kondisi bodi dan mempercepat rotasi pit."
        demoAccounts={[
          {
            label: "Bayu Hendrawan",
            subtitle: "Service Advisor Senior",
            email: "advisor@bengkelpro.id",
            pin: "2001",
          },
        ]}
        onAuthenticated={setSession}
      />
    );
  }

  return (
    <PortalSidebarShell
      roleLabel="Service Advisor"
      divisionLabel="Front Desk"
      userName={session.fullName}
      avatarSrc="/images/login-advisor.jpg"
      items={ADVISOR_ITEMS}
      onLogout={() => {
        clearStaffSession("ADVISOR");
        setSession(null);
      }}
    >
      {children(session)}
    </PortalSidebarShell>
  );
}
