import { Suspense } from "react";
import { CustomerPortalClient } from "@/components/CustomerPortalClient";

export default function PelangganPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-500">
          Memuat Portal Pelanggan...
        </div>
      }
    >
      <CustomerPortalClient />
    </Suspense>
  );
}
