import { Suspense } from "react";
import { BookingClient } from "@/components/BookingClient";

export default function BookingPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-500">
          Menyiapkan formulir booking...
        </div>
      }
    >
      <BookingClient />
    </Suspense>
  );
}
