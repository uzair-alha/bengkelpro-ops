import Link from "next/link";

export function SiteFooter({ compact = false }: { compact?: boolean }) {
  return (
    <footer className="no-print border-t border-[var(--dark-border)] bg-[var(--dark-surface)] text-neutral-300">
      <div
        className={`mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${
          compact ? "py-6" : "py-10"
        }`}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-base font-medium tracking-tight text-white">
              BengkelPro Ops
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              Sistem Manajemen Operasional Bengkel Motor Modern, Pit Mekanik & Gudang Suku Cadang
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-neutral-300">
            <Link href="/beranda" className="transition-colors hover:text-white">
              Beranda
            </Link>
            <Link href="/booking" className="transition-colors hover:text-white">
              Booking servis
            </Link>
            <Link href="/pelanggan" className="transition-colors hover:text-white">
              Portal pelanggan
            </Link>
            <Link href="/" className="transition-colors hover:text-white">
              Ringkasan sistem
            </Link>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-2 border-t border-[var(--dark-border)] pt-5 text-xs text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <p>Kemang, Jakarta Selatan · Senin-Minggu 08:30-18:00 WIB</p>
          <a
            href="https://github.com/uzair-alha"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-neutral-300 transition-colors hover:text-white"
          >
            Built by uzair-alha
          </a>
        </div>
      </div>
    </footer>
  );
}
