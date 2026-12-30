"use client";

import { useState } from "react";
import Link from "next/link";
import { Copy, Check } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { Reveal } from "@/components/Reveal";
import { SiteFooter } from "@/components/SiteFooter";

const MODULE_CARDS = [
  {
    title: "Beranda & Booking Online",
    roleLabel: "Publik & Calon Pelanggan",
    route: "/beranda",
    secondaryRoute: "/booking",
    image: "/images/preview-beranda.png",
    fallbackImage: "/images/hero-workshop.jpg",
    summary:
      "Halaman layanan bengkel modern dengan pilihan paket transparan dan pendaftaran jadwal online yang menerbitkan Kode Booking serta PIN 4 digit.",
  },
  {
    title: "Portal Pelanggan",
    roleLabel: "Pelanggan Kendaraan",
    route: "/pelanggan",
    image: "/images/preview-pelanggan.png",
    fallbackImage: "/images/workshop-pit-inspection.jpg",
    summary:
      "Lacak progres 6 tahap servis secara langsung, tinjau foto komponen aus untuk persetujuan suku cadang tambahan, dan cek riwayat kilometer servis.",
  },
  {
    title: "Service Advisor Front Desk",
    roleLabel: "Service Advisor",
    route: "/advisor",
    image: "/images/preview-advisor.png",
    fallbackImage: "/images/login-advisor.jpg",
    summary:
      "Kelola booking online, antrean SPK ber-QR, formulir inspeksi fisik 9 titik, dan arsip riwayat pemeriksaan pada 4 halaman kerja terpisah.",
  },
  {
    title: "Stasiun Pit Mekanik",
    roleLabel: "Mekanik Pit",
    route: "/mekanik",
    image: "/images/preview-mekanik.png",
    fallbackImage: "/images/login-mechanic.jpg",
    summary:
      "Meja kerja pit ramah tablet untuk checklist SOP servis otomatis sesuai paket, unggah foto komponen aus ke pelanggan, dan ringkasan unit selesai.",
  },
  {
    title: "Gudang Suku Cadang",
    roleLabel: "Gudang Suku Cadang",
    route: "/gudang",
    image: "/images/preview-gudang.png",
    fallbackImage: "/images/login-warehouse.jpg",
    summary:
      "Pantau dashboard analitik stok barang, kelola katalog & pemetaan rak per kategori, serta serah-terima antrean part yang memotong stok otomatis.",
  },
  {
    title: "Panel Admin & Kasir",
    roleLabel: "Admin & Kasir",
    route: "/admin",
    image: "/images/preview-admin.png",
    fallbackImage: "/images/login-admin.jpg",
    summary:
      "Analitik performa bengkel 7 hari, kalkulasi komisi mekanik, pelunasan kasir (QRIS, Tunai, Transfer) beserta cetak Nota Dinas ber-QR, dan CRUD master data.",
  },
];

const DEMO_ACCOUNTS = [
  {
    role: "Pelanggan · Persetujuan Part",
    name: "Rizky Pratama",
    loginLabel: "Nomor polisi",
    credential: "B 4123 TZX",
    pin: "1101",
    note: "Honda Vario 160 (2 usulan part aus siap disetujui)",
    href: "/pelanggan",
  },
  {
    role: "Pelanggan · Antre Gudang",
    name: "Anita Wijaya",
    loginLabel: "Nomor polisi",
    credential: "B 3890 SIK",
    pin: "1102",
    note: "Yamaha NMAX 155 (part disetujui, antre gudang)",
    href: "/pelanggan",
  },
  {
    role: "Service Advisor",
    name: "Bayu Hendrawan",
    loginLabel: "Email staf",
    credential: "advisor@bengkelpro.id",
    pin: "2001",
    note: "Front desk, inspeksi 9 titik & penerbitan SPK",
    href: "/advisor",
  },
  {
    role: "Mekanik Pit 1",
    name: "Agus Santoso",
    loginLabel: "Email staf",
    credential: "mekanik1@bengkelpro.id",
    pin: "4001",
    note: "Pit 1 matic besar (tersedia juga mekanik2 & mekanik3)",
    href: "/mekanik",
  },
  {
    role: "Gudang Suku Cadang",
    name: "Hendra Wijaya",
    loginLabel: "Email staf",
    credential: "gudang@bengkelpro.id",
    pin: "3001",
    note: "Antrean pengeluaran part & katalog stok rak",
    href: "/gudang",
  },
  {
    role: "Admin & Kasir",
    name: "Siti Rahmawati",
    loginLabel: "Email staf",
    credential: "admin@bengkelpro.id",
    pin: "9001",
    note: "Analitik 7 hari, billing kasir & master data CRUD",
    href: "/admin",
  },
];

const FLOW_STEPS = [
  {
    entity: "Pelanggan",
    title: "Booking & pantau progres",
    detail:
      "Daftar jadwal secara daring, peroleh tiket PIN 4 digit, lalu setujui usulan part tambahan berdasarkan foto aktual dari pit.",
  },
  {
    entity: "Service Advisor",
    title: "Inspeksi 9 titik & SPK",
    detail:
      "Dokumentasikan kondisi bodi, oli, rem, serta kelistrikan saat motor tiba, lalu terbitkan SPK ber-QR dan pilih pit mekanik.",
  },
  {
    entity: "Mekanik Pit",
    title: "SOP servis & foto part aus",
    detail:
      "Kerjakan checklist tahapan perawatan di tablet pit, ajukan komponen rusak dengan bukti foto, dan tutup kerja setelah part terpasang.",
  },
  {
    entity: "Gudang Suku Cadang",
    title: "Serah fisik & potong stok",
    detail:
      "Siapkan suku cadang yang telah disetujui pelanggan sesuai lokasi rak dan potong stok otomatis saat diserahkan ke pit.",
  },
  {
    entity: "Admin & Kasir",
    title: "Rekap billing & analitik",
    detail:
      "Tagihkan jasa dan part terpasang tanpa selisih, cetak Nota Dinas ber-QR, dan evaluasi performa bengkel 7 hari terakhir.",
  },
];

export function RingkasanClient() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  async function copyText(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-ink)]">
      {/* Compact Single-Row Mobile-Safe Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2.5 text-base font-semibold tracking-tight text-[var(--fg-ink)]"
          >
            <BrandMark size={30} />
            <span>BengkelPro</span>
          </Link>

          <div className="flex shrink-0 items-center gap-3">
            <Link
              href="/beranda"
              className="text-xs font-medium text-[var(--fg-sec)] transition-colors hover:text-[var(--fg-ink)] sm:text-sm"
            >
              Beranda
            </Link>
            <Link
              href="/booking"
              className="bg-[var(--fg-ink)] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-neutral-800 sm:px-4"
            >
              Booking
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        {/* Intro Block with Sharp Editorial Hero Visual */}
        <Reveal>
          <section className="grid gap-8 border-b border-[var(--border-hairline)] pb-12 lg:grid-cols-12 lg:items-center lg:gap-10">
            <div className="lg:col-span-6">
              <p className="text-xs font-medium text-[var(--fg-muted)]">
                Ringkasan arsitektur operasional bengkel motor
              </p>
              <h1 className="mt-3 text-3xl font-medium leading-[1.08] tracking-[-0.025em] text-[var(--fg-ink)] sm:text-5xl">
                Satu alur kerja presisi dari booking pelanggan hingga nota kasir
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-[var(--fg-sec)] sm:text-base">
                BengkelPro Ops memisahkan 5 divisi operasional bengkel motor ke dalam portal
                masing-masing: Pelanggan, Service Advisor, Mekanik Pit, Gudang Suku Cadang, serta
                Admin & Kasir. Pilih modul di bawah untuk meninjau alur kerja secara langsung.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/beranda"
                  className="bg-[var(--accent-brake)] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)]"
                >
                  Buka beranda publik
                </Link>
                <a
                  href="#kredensial-demo"
                  className="border border-[var(--border-strong)] bg-white px-5 py-3 text-sm font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-raised)]"
                >
                  Lihat akun 5 peran
                </a>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="border border-[var(--border-hairline)] bg-white p-2">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#141413]">
                  <img
                    src="/images/workshop-pit-inspection.jpg"
                    alt="Mekanik dan Service Advisor BengkelPro memeriksa sepeda motor di area pit modern"
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/45 to-transparent px-5 pt-10 pb-4 text-white">
                    <p className="text-[11px] font-medium tracking-wider text-white/75 uppercase">
                      BengkelPro Ops · 5 Divisi Terintegrasi
                    </p>
                    <p className="mt-0.5 text-xs text-white/95">
                      Booking Online · Inspeksi 9 Titik · Pit Mekanik · Gudang · Kasir & Analitik
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </Reveal>

        {/* 6 Live Preview Module Cards */}
        <section className="mt-12">
          <div className="mb-6">
            <h2 className="text-2xl font-medium tracking-[-0.02em] text-[var(--fg-ink)]">
              Eksplorasi 6 modul aplikasi
            </h2>
            <p className="mt-1 text-sm text-[var(--fg-sec)]">
              Setiap peran beroperasi pada ruang kerja terpisah sesuai tanggung jawabnya.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {MODULE_CARDS.map((card, idx) => (
              <Reveal key={card.route} delay={idx * 0.03}>
                <div className="flex h-full flex-col border border-[var(--border-hairline)] bg-white transition-colors hover:border-[var(--border-strong)]">
                  <Link
                    href={card.route}
                    className="block aspect-[16/10] w-full overflow-hidden border-b border-[var(--border-hairline)] bg-[var(--bg-raised)]"
                  >
                    <img
                      src={card.image}
                      alt={`Pratinjau ${card.title}`}
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.fallbackApplied) {
                          target.dataset.fallbackApplied = "1";
                          target.src = card.fallbackImage;
                        }
                      }}
                      className="h-full w-full object-cover object-top"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                      <span>{card.roleLabel}</span>
                      <span>{card.route}</span>
                    </div>
                    <h3 className="mt-2 text-base font-medium text-[var(--fg-ink)]">
                      {card.title}
                    </h3>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-[var(--fg-sec)]">
                      {card.summary}
                    </p>
                    <div className="mt-5 flex items-center gap-2 border-t border-[var(--border-hairline)] pt-4">
                      <Link
                        href={card.route}
                        className="flex-1 border border-[var(--fg-ink)] bg-[var(--fg-ink)] px-4 py-2.5 text-center text-xs font-medium text-white transition-colors hover:bg-neutral-800"
                      >
                        Buka modul
                      </Link>
                      {card.secondaryRoute && (
                        <Link
                          href={card.secondaryRoute}
                          className="border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)]"
                        >
                          Booking
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* 5-Entity Operational Flow */}
        <section className="mt-14 border border-[var(--border-hairline)] bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-medium tracking-[-0.02em] text-[var(--fg-ink)]">
            Alur kerja terintegrasi 5 entitas
          </h2>
          <p className="mt-1 text-sm text-[var(--fg-sec)]">
            Setiap perpindahan status tercatat otomatis agar selisih stok dan miskomunikasi antara
            pit, gudang, serta kasir dapat dihilangkan.
          </p>

          <div className="mt-6 grid divide-y divide-[var(--border-hairline)] border-t border-[var(--border-hairline)] md:grid-cols-5 md:divide-x md:divide-y-0">
            {FLOW_STEPS.map((step) => (
              <div key={step.entity} className="py-5 md:px-4 md:first:pl-0 md:last:pr-0">
                <span className="text-xs font-medium text-[var(--accent-brake)]">
                  {step.entity}
                </span>
                <h3 className="mt-1.5 text-sm font-medium text-[var(--fg-ink)]">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-sec)]">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 1-Click Copy Demo Credentials */}
        <section
          id="kredensial-demo"
          className="mt-14 scroll-mt-20 border border-[var(--border-hairline)] bg-white p-6 sm:p-8"
        >
          <h2 className="text-2xl font-medium tracking-[-0.02em] text-[var(--fg-ink)]">
            Akun demo siap uji coba
          </h2>
          <p className="mt-1 text-sm text-[var(--fg-sec)]">
            Salin kredensial dalam satu klik atau gunakan tombol akses cepat di masing-masing
            halaman login.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {DEMO_ACCOUNTS.map((acc) => {
              const credKey = `${acc.credential}-cred`;
              const pinKey = `${acc.credential}-pin`;
              return (
                <div
                  key={acc.credential}
                  className="flex flex-col justify-between border border-[var(--border-hairline)] bg-[var(--bg-canvas)] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[var(--fg-muted)]">{acc.role}</span>
                      <Link
                        href={acc.href}
                        className="text-xs font-medium text-[var(--accent-brake)] hover:underline"
                      >
                        Buka
                      </Link>
                    </div>
                    <p className="mt-2 text-base font-medium text-[var(--fg-ink)]">{acc.name}</p>
                    <p className="mt-0.5 text-xs text-[var(--fg-sec)]">{acc.note}</p>
                  </div>

                  <div className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-3">
                    <div className="flex items-center justify-between gap-2 border border-[var(--border-hairline)] bg-white px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <span className="block text-[11px] text-[var(--fg-muted)]">
                          {acc.loginLabel}
                        </span>
                        <span className="block truncate font-medium text-[var(--fg-ink)]">
                          {acc.credential}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(credKey, acc.credential)}
                        className="inline-flex shrink-0 items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-raised)]"
                      >
                        {copiedId === credKey ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--status-ready-fg)]" />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Salin
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 border border-[var(--border-hairline)] bg-white px-3 py-2 text-xs">
                      <div>
                        <span className="block text-[11px] text-[var(--fg-muted)]">PIN 4 digit</span>
                        <span className="tabular-nums font-medium tracking-wider text-[var(--fg-ink)]">
                          {acc.pin}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(pinKey, acc.pin)}
                        className="inline-flex shrink-0 items-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-raised)]"
                      >
                        {copiedId === pinKey ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--status-ready-fg)]" />
                            Disalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Salin PIN
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
