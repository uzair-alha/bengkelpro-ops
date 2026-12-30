"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { BrandMark } from "@/components/BrandMark";
import { HorizontalServiceRail } from "@/components/HorizontalServiceRail";
import { Reveal } from "@/components/Reveal";
import { SiteFooter } from "@/components/SiteFooter";
import { formatCategoryLabel, formatRupiah, ServicePackageItem } from "@/lib/types";

const EDITORIAL_SERVICES = [
  {
    title: "Servis berkala & tune-up",
    duration: "35 menit",
    startingPrice: "Rp 85.000",
    image: "/images/service-tuneup.jpg",
    description:
      "Pengecekan busi, pembersihan filter udara, penyetelan langsam, pengecekan aki, dan ganti oli sesuai standar pabrikan.",
  },
  {
    title: "Perawatan CVT & transmisi",
    duration: "45 menit",
    startingPrice: "Rp 120.000",
    image: "/images/service-cvt.jpg",
    description:
      "Bongkar penuh rumah roller, pembersihan kampas ganda dan mangkok kopling, ukur ketebalan V-Belt, serta pelumasan pulley.",
  },
  {
    title: "Sistem pengereman & kaki-kaki",
    duration: "40 menit",
    startingPrice: "Rp 95.000",
    image: "/images/service-brakes.jpg",
    description:
      "Pembersihan piston kaliper hidrolik, ukur ketebalan kampas rem depan-belakang, kuras minyak rem DOT 4, dan cek suspensi.",
  },
  {
    title: "Servis besar & ruang bakar",
    duration: "90 menit",
    startingPrice: "Rp 250.000",
    image: "/images/service-overhaul.jpg",
    description:
      "Pembersihan kerak karbon piston, penyetelan celah klep, penggantian gasket kepala silinder, serta uji kompresi akhir.",
  },
];

const OFFICIAL_PARTS = [
  {
    name: "Oli Mesin Synthetic 10W-40",
    meta: "OIL-SYN-1040 · Rak A-01 · 1L",
    price: "Rp 65.000",
    image: "/images/part-synthetic-oil.jpg",
  },
  {
    name: "Kampas Rem Depan Keramik",
    meta: "BRK-PAD-FR · Rak C-01 · Set",
    price: "Rp 65.000",
    image: "/images/part-brake-pad.jpg",
  },
  {
    name: "V-Belt CVT Kevlar Heavy Duty",
    meta: "CVT-BLT-KVL · Rak D-01 · Pcs",
    price: "Rp 165.000",
    image: "/images/part-kevlar-belt.jpg",
  },
  {
    name: "Busi Iridium Standard",
    meta: "SPK-IRD-STD · Rak B-02 · Pcs",
    price: "Rp 95.000",
    image: "/images/part-iridium-plug.jpg",
  },
];

const FALLBACK_PACKAGES: ServicePackageItem[] = [
  {
    id: "pkg-1",
    package_name: "Servis Ringan Berkala",
    category: "BERKALA",
    base_price: 85000,
    estimated_duration_minutes: 35,
    description:
      "Inspeksi 9 titik, bersihkan filter udara, setel rem, cek tegangan aki dan tekanan ban.",
    is_active: true,
  },
  {
    id: "pkg-2",
    package_name: "Perawatan CVT Premium",
    category: "CVT_TRANSMISI",
    base_price: 120000,
    estimated_duration_minutes: 45,
    description:
      "Bongkar penuh transmisi CVT, kampas ganda, roller weight, pulley, dan cek ketebalan V-Belt.",
    is_active: true,
  },
  {
    id: "pkg-3",
    package_name: "Servis Lengkap Injeksi",
    category: "BERKALA",
    base_price: 150000,
    estimated_duration_minutes: 50,
    description:
      "Servis ringan ditambah pembersihan throttle body, kalibrasi injektor, cek ECU, dan cek busi.",
    is_active: true,
  },
  {
    id: "pkg-4",
    package_name: "Servis Besar & Ruang Bakar",
    category: "PERBAIKAN_BERAT",
    base_price: 250000,
    estimated_duration_minutes: 90,
    description:
      "Pembersihan kerak karbon ruang bakar, setel celah klep, perawatan CVT/rantai, dan uji jalan.",
    is_active: true,
  },
];

export function BerandaClient() {
  const [packages, setPackages] = useState<ServicePackageItem[]>(FALLBACK_PACKAGES);
  const [scrolled, setScrolled] = useState(false);
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    let active = true;
    fetch("/api/bookings")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.packages && data.packages.length > 0) {
          setPackages(data.packages);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div id="hero" className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-ink)]">
      {/* Transparent-to-Solid Single-Row Navigation with Custom 0px BrandMark */}
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
          scrolled
            ? "border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 text-[var(--fg-ink)] backdrop-blur-xs"
            : "border-b border-transparent bg-transparent text-white"
        }`}
      >
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a
            href="#hero"
            className="inline-flex shrink-0 items-center gap-3 text-[18px] font-semibold tracking-tight sm:text-[19px]"
          >
            <BrandMark inverted={!scrolled} size={38} />
            <span>BengkelPro</span>
          </a>

          <nav
            className={`hidden items-center gap-7 text-xs font-medium uppercase tracking-[0.14em] md:flex ${
              scrolled ? "text-[var(--fg-sec)]" : "text-white/85"
            }`}
          >
            <a
              href="#layanan"
              className={`transition-colors ${
                scrolled ? "hover:text-[var(--fg-ink)]" : "hover:text-white"
              }`}
            >
              Layanan
            </a>
            <a
              href="#tarif"
              className={`transition-colors ${
                scrolled ? "hover:text-[var(--fg-ink)]" : "hover:text-white"
              }`}
            >
              Daftar tarif
            </a>
            <a
              href="#suku-cadang"
              className={`transition-colors ${
                scrolled ? "hover:text-[var(--fg-ink)]" : "hover:text-white"
              }`}
            >
              Suku cadang
            </a>
            <Link
              href="/"
              className={`transition-colors ${
                scrolled ? "hover:text-[var(--fg-ink)]" : "hover:text-white"
              }`}
            >
              Ringkasan
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-4 sm:gap-5">
            <Link
              href="/pelanggan"
              className={`text-xs font-medium transition-colors sm:text-[13px] ${
                scrolled
                  ? "text-[var(--fg-ink)] hover:text-[var(--fg-sec)]"
                  : "text-white/90 hover:text-white"
              }`}
            >
              Portal pelanggan
            </Link>
            <Link
              href="/booking"
              className={`px-4 py-2 text-xs font-medium transition-colors sm:text-[13px] ${
                scrolled
                  ? "bg-[var(--fg-ink)] text-white hover:bg-neutral-800"
                  : "bg-white text-[var(--fg-ink)] hover:bg-neutral-200"
              }`}
            >
              Booking servis
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Full-Viewport Cinema Hero (Stark Future Lower-Third Centered Architecture, 0px BengkelPro Identity) */}
        <section className="relative h-dvh min-h-[640px] w-full overflow-hidden bg-[var(--dark-surface)]">
          <motion.img
            src="/images/hero-workshop.jpg"
            alt="Ruang pit kerja BengkelPro dengan lift hidrolik modern"
            initial={prefersReduced ? { opacity: 0.9 } : { scale: 1.07, opacity: 0.85 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: prefersReduced ? 0.2 : 1.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />

          {/* Top scrim solely for transparent navbar readability */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/75 via-black/32 to-transparent" />

          {/* Bottom vignette scrim leaving the center workshop pit bright and unobstructed */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-black/88 via-black/48 to-transparent" />

          {/* Lower-third centered headline, 1-line subtitle, and uniform 3-button sharp 0px action row */}
          <div className="relative z-10 flex h-full flex-col justify-end px-4 pb-12 sm:px-6 sm:pb-16 lg:px-8 lg:pb-20">
            <div className="mx-auto w-full max-w-3xl text-center">
              <motion.h1
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.2 : 0.95,
                  delay: prefersReduced ? 0 : 0.14,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="text-[26px] font-semibold uppercase leading-[1.16] tracking-[0.06em] text-white sm:text-[34px] lg:text-[40px]"
              >
                Servis motor harian,
                <br />
                tanpa kejutan biaya
              </motion.h1>
              <motion.p
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.2 : 0.9,
                  delay: prefersReduced ? 0 : 0.32,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed text-neutral-200 sm:text-[15px]"
              >
                Jadwalkan pit dari ponsel, pantau progres langsung, dan setujui part hanya setelah
                melihat foto mekanik.
              </motion.p>

              <motion.div
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0.2 : 0.9,
                  delay: prefersReduced ? 0 : 0.48,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:gap-4"
              >
                <Link
                  href="/booking"
                  className="inline-flex h-10 min-w-[146px] items-center justify-center bg-[var(--accent-brake)] px-5 text-xs font-semibold tracking-[0.02em] text-white transition-colors duration-300 hover:bg-[var(--accent-brake-hover)] sm:min-w-[162px] sm:text-[13px]"
                >
                  Booking servis
                </Link>
                <Link
                  href="/pelanggan"
                  className="inline-flex h-10 min-w-[146px] items-center justify-center bg-white px-5 text-xs font-semibold tracking-[0.02em] text-[var(--fg-ink)] transition-colors duration-300 hover:bg-neutral-200 sm:min-w-[162px] sm:text-[13px]"
                >
                  Cek status motor
                </Link>
                <a
                  href="#tarif"
                  className="inline-flex h-10 min-w-[146px] items-center justify-center bg-white px-5 text-xs font-semibold tracking-[0.02em] text-[var(--fg-ink)] transition-colors duration-300 hover:bg-neutral-200 sm:min-w-[162px] sm:text-[13px]"
                >
                  Daftar tarif
                </a>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Single-Row Horizontal Scrollable Service Showcase with Scroll Parallax */}
        <HorizontalServiceRail items={EDITORIAL_SERVICES} />

        {/* 2-Column Workshop Rate Sheet & Official Spare Parts Ledger */}
        <section
          id="tarif"
          className="scroll-mt-20 border-y border-[var(--border-hairline)] bg-white"
        >
          <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid gap-14 lg:grid-cols-12">
              {/* Left: Live Service Packages Rate Sheet */}
              <div className="lg:col-span-6 lg:border-r lg:border-[var(--border-hairline)] lg:pr-12">
                <Reveal>
                  <h2 className="text-2xl font-medium tracking-[-0.02em] text-[var(--fg-ink)] sm:text-3xl">
                    Daftar tarif paket servis
                  </h2>
                  <p className="mt-2 text-sm text-[var(--fg-sec)]">
                    Tarif jasa resmi bengkel. Pembayaran dilakukan di kasir setelah motor lulus uji
                    jalan.
                  </p>
                </Reveal>

                <div className="mt-8 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                  {packages.map((pkg, idx) => (
                    <Reveal key={pkg.id} delay={Math.min(idx * 0.07, 0.42)} yOffset={24}>
                      <div className="flex flex-col gap-3 py-5 transition-colors duration-300 hover:bg-[var(--bg-canvas)]/70 sm:flex-row sm:items-center sm:justify-between sm:px-2">
                        <div className="pr-4">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                            <h3 className="text-base font-medium text-[var(--fg-ink)]">
                              {pkg.package_name}
                            </h3>
                            <span className="text-xs text-[var(--fg-muted)]">
                              {formatCategoryLabel(pkg.category)} · {pkg.estimated_duration_minutes}{" "}
                              mnt
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-[var(--fg-muted)]">
                            {pkg.description}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                          <span className="tabular-nums text-base font-medium text-[var(--fg-ink)]">
                            {formatRupiah(pkg.base_price)}
                          </span>
                          <Link
                            href={`/booking?package=${encodeURIComponent(pkg.id)}`}
                            className="text-xs font-medium text-[var(--accent-brake)] transition-colors hover:text-[var(--accent-brake-hover)]"
                          >
                            Pilih paket
                          </Link>
                        </div>
                      </div>
                    </Reveal>
                  ))}
                </div>

                <Reveal delay={0.18} yOffset={20} className="mt-7">
                  <Link
                    href="/booking"
                    className="inline-block bg-[var(--fg-ink)] px-5 py-3 text-sm font-medium text-white transition-colors duration-300 hover:bg-neutral-800"
                  >
                    Booking jadwal servis
                  </Link>
                </Reveal>
              </div>

              {/* Right: Official Spare Parts Studio Ledger */}
              <div id="suku-cadang" className="scroll-mt-24 lg:col-span-6 lg:pl-2">
                <Reveal delay={0.12}>
                  <h2 className="text-2xl font-medium tracking-[-0.02em] text-[var(--fg-ink)] sm:text-3xl">
                    Suku cadang resmi gudang
                  </h2>
                  <p className="mt-2 text-sm text-[var(--fg-sec)]">
                    Tercatat per SKU dari rak gudang langsung ke lembar SPK dan nota akhir tanpa
                    selisih.
                  </p>
                </Reveal>

                <div className="mt-8 divide-y divide-[var(--border-hairline)] border-y border-[var(--border-hairline)]">
                  {OFFICIAL_PARTS.map((part, idx) => (
                    <Reveal key={part.name} delay={0.12 + idx * 0.09} yOffset={24}>
                      <div className="flex items-center gap-4 py-4 transition-colors duration-300 hover:bg-[var(--bg-canvas)]/70 sm:px-2">
                        <img
                          src={part.image}
                          alt={part.name}
                          className="h-16 w-16 shrink-0 border border-[var(--border-hairline)] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-[var(--fg-ink)]">
                            {part.name}
                          </p>
                          <p className="mt-0.5 text-xs text-[var(--fg-muted)]">{part.meta}</p>
                        </div>
                        <span className="tabular-nums shrink-0 text-sm font-medium text-[var(--fg-ink)]">
                          {part.price}
                        </span>
                      </div>
                    </Reveal>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Calm Editorial Pit Promise Spread */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <motion.div
              initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 1.05, y: 24 }}
              whileInView={prefersReduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: prefersReduced ? 0.2 : 1.05, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden lg:col-span-6"
            >
              <img
                src="/images/workshop-pit-inspection.jpg"
                alt="Pemeriksaan motor pelanggan pada lift hidrolik BengkelPro"
                className="aspect-[16/10] w-full object-cover"
              />
            </motion.div>

            <div className="lg:col-span-6">
              <Reveal>
                <h2 className="text-2xl font-medium leading-[1.18] tracking-[-0.02em] text-[var(--fg-ink)] sm:text-3xl">
                  Cara kerja bengkel yang menghargai waktu Anda
                </h2>
              </Reveal>

              <div className="mt-8 space-y-6">
                <Reveal delay={0.12} yOffset={24} className="border-t border-[var(--border-hairline)] pt-5">
                  <h3 className="text-sm font-medium text-[var(--fg-ink)]">
                    Dokumentasi 9 titik sebelum bongkar
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-sec)]">
                    Kondisi bodi, bahan bakar, rem, aki, dan oli dicatat bersama Service Advisor
                    agar tidak ada kesalahpahaman saat motor diambil.
                  </p>
                </Reveal>

                <Reveal delay={0.24} yOffset={24} className="border-t border-[var(--border-hairline)] pt-5">
                  <h3 className="text-sm font-medium text-[var(--fg-ink)]">
                    Foto bukti sebelum ganti suku cadang
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-sec)]">
                    Mekanik tidak pernah mengganti komponen di luar paket tanpa persetujuan Anda di
                    Portal Pelanggan lengkap dengan bukti foto aktual.
                  </p>
                </Reveal>

                <Reveal delay={0.36} yOffset={24} className="border-t border-[var(--border-hairline)] pt-5">
                  <h3 className="text-sm font-medium text-[var(--fg-ink)]">
                    Riwayat kilometer tersimpan otomatis
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[var(--fg-sec)]">
                    Setiap perawatan tercatat rapi beserta target kilometer servis berikutnya dan
                    garansi pengerjaan selama 14 hari.
                  </p>
                </Reveal>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
