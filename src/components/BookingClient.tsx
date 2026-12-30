"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Copy, AlertCircle } from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { SiteFooter } from "@/components/SiteFooter";
import { LicensePlate } from "@/components/LicensePlate";
import {
  BOOKING_TIME_SLOTS,
  evaluateSlotAvailability,
  ExistingBookingInterval,
  formatDurationId,
  WORKSHOP_CLOSE_LABEL,
} from "@/lib/booking-schedule";
import {
  formatCategoryLabel,
  formatNumberId,
  formatRupiah,
  ServicePackageItem,
} from "@/lib/types";

interface BookingConfirmation {
  bookingCode: string;
  accessPin: string;
  plateNumber: string;
  customerName: string;
  motorcycleLabel: string;
  scheduledDate: string;
  scheduledTime: string;
  estimatedEndTime: string;
  selectedPackageNames: string[];
  totalDurationMinutes: number;
  estimatedTotalIdr: number;
}

export function BookingClient() {
  const searchParams = useSearchParams();
  const preselectedPackageId = searchParams.get("package") || "";

  const [packages, setPackages] = useState<ServicePackageItem[]>([]);
  const [serverToday, setServerToday] = useState("");
  const [activeMechanicsCount, setActiveMechanicsCount] = useState<number>(3);
  const [bookedIntervals, setBookedIntervals] = useState<ExistingBookingInterval[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [email, setEmail] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [brand, setBrand] = useState("Honda");
  const [modelName, setModelName] = useState("");
  const [vehicleType, setVehicleType] = useState("Matic");
  const [productionYear, setProductionYear] = useState("2023");
  const [engineCc, setEngineCc] = useState("150");
  const [currentOdometer, setCurrentOdometer] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTime, setScheduledTime] = useState("10:00");
  const [selectedPackageIds, setSelectedPackageIds] = useState<string[]>(
    preselectedPackageId ? [preselectedPackageId] : []
  );
  const [complaintNotes, setComplaintNotes] = useState("");

  // Initial load of packages + today's capacity
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setLoadingSlots(true);
      fetch("/api/bookings")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data) return;
          const today = data.serverToday || "";
          setServerToday(today);
          setScheduledDate((prev) => prev || today);
          setActiveMechanicsCount(
            typeof data.activeMechanicsCount === "number" ? data.activeMechanicsCount : 3
          );
          setBookedIntervals(Array.isArray(data.bookedIntervals) ? data.bookedIntervals : []);
          const list: ServicePackageItem[] = data.packages || [];
          setPackages(list);
          if (list.length > 0) {
            setSelectedPackageIds((prev) => {
              const validPrev = prev.filter((id) => list.some((p) => p.id === id));
              if (validPrev.length > 0) return validPrev;
              return [list[0].id];
            });
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingSlots(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const selectedPackages = packages.filter((p) => selectedPackageIds.includes(p.id));
  const totalDurationMinutes = selectedPackages.reduce(
    (sum, p) => sum + (Number(p.estimated_duration_minutes) || 45),
    0
  );
  const totalBasePrice = selectedPackages.reduce((sum, p) => sum + (Number(p.base_price) || 0), 0);
  const evaluatedSlots = BOOKING_TIME_SLOTS.map((slot) =>
    evaluateSlotAvailability(
      slot,
      totalDurationMinutes || 45,
      activeMechanicsCount,
      bookedIntervals
    )
  );
  const activeSlotInfo = evaluatedSlots.find((s) => s.time === scheduledTime && s.available) || null;

  // Refresh pit capacity & booked intervals whenever the chosen date changes
  function handleDateChange(nextDate: string) {
    setScheduledDate(nextDate);
    setSlotNotice(null);
    setError(null);
    if (!nextDate) return;

    setLoadingSlots(true);
    fetch(`/api/bookings?date=${encodeURIComponent(nextDate)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const nextMechCount =
          typeof data.activeMechanicsCount === "number" ? data.activeMechanicsCount : 3;
        const nextIntervals: ExistingBookingInterval[] = Array.isArray(data.bookedIntervals)
          ? data.bookedIntervals
          : [];
        setActiveMechanicsCount(nextMechCount);
        setBookedIntervals(nextIntervals);

        if (scheduledTime) {
          const check = evaluateSlotAvailability(
            scheduledTime,
            totalDurationMinutes || 45,
            nextMechCount,
            nextIntervals
          );
          if (!check.available) {
            setScheduledTime("");
            setSlotNotice(
              `Jam ${scheduledTime} WIB tidak tersedia pada ${nextDate} (${check.reason}). Silakan pilih jam lain.`
            );
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingSlots(false));
  }

  function togglePackage(pkgId: string) {
    setError(null);
    const exists = selectedPackageIds.includes(pkgId);
    if (exists && selectedPackageIds.length === 1) {
      setSlotNotice("Minimal 1 paket servis harus dipilih.");
      return;
    }

    const nextIds = exists
      ? selectedPackageIds.filter((id) => id !== pkgId)
      : [...selectedPackageIds, pkgId];
    setSelectedPackageIds(nextIds);

    const nextDuration = packages
      .filter((p) => nextIds.includes(p.id))
      .reduce((sum, p) => sum + (Number(p.estimated_duration_minutes) || 45), 0);

    if (scheduledTime) {
      const check = evaluateSlotAvailability(
        scheduledTime,
        nextDuration,
        activeMechanicsCount,
        bookedIntervals
      );
      if (!check.available) {
        setScheduledTime("");
        setSlotNotice(
          `Jam ${scheduledTime} WIB dilepas karena total durasi ${nextDuration} menit ${
            check.status === "EXCEEDS_CLOSING"
              ? `melewati jam tutup ${WORKSHOP_CLOSE_LABEL} WIB`
              : "bentrok dengan kapasitas pit"
          }. Silakan pilih jam lebih awal.`
        );
        return;
      }
    }
    setSlotNotice(null);
  }

  function handleFillSample() {
    const suffix = String(Math.floor(1000 + Math.random() * 8999));
    setFullName("Fajar Nugraha");
    setPhoneNumber("080000000299");
    setEmail("fajar.nugraha@contoh.id");
    setPlateNumber(`B ${suffix} BKP`);
    setBrand("Honda");
    setModelName("PCX 160 ABS");
    setVehicleType("Matic");
    setProductionYear("2024");
    setEngineCc("160");
    setCurrentOdometer("11400");
    setScheduledDate(serverToday || scheduledDate);

    const sampleIds =
      packages.length >= 2
        ? [packages[0].id, packages[1].id]
        : packages.length === 1
          ? [packages[0].id]
          : [];
    if (sampleIds.length > 0) {
      setSelectedPackageIds(sampleIds);
    }

    const sampleDur = packages
      .filter((p) => sampleIds.includes(p.id))
      .reduce((sum, p) => sum + (Number(p.estimated_duration_minutes) || 45), 0);

    const firstAvailable = BOOKING_TIME_SLOTS.map((slot) =>
      evaluateSlotAvailability(slot, sampleDur || 45, activeMechanicsCount, bookedIntervals)
    ).find((s) => s.available);

    setScheduledTime(firstAvailable ? firstAvailable.time : "");
    setComplaintNotes(
      "Tarikan awal agak bergetar saat macet dan mohon dicek ketebalan kampas rem depan."
    );
    setSlotNotice(null);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (selectedPackageIds.length === 0) {
      setError("Pilih minimal 1 paket servis terlebih dahulu.");
      return;
    }

    if (!activeSlotInfo) {
      setError("Pilih jam kedatangan yang masih tersedia sesuai total durasi pengerjaan.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phoneNumber,
          email,
          plateNumber,
          brand,
          modelName,
          vehicleType,
          productionYear: Number(productionYear) || 2023,
          engineCc: Number(engineCc) || 150,
          currentOdometer: Number(currentOdometer) || 0,
          scheduledDate: scheduledDate || serverToday,
          scheduledTime: activeSlotInfo.time,
          servicePackageIds: selectedPackageIds,
          complaintNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Gagal menyimpan jadwal booking.");
        // Refresh capacity immediately on 409 conflict
        if (res.status === 409 && scheduledDate) {
          handleDateChange(scheduledDate);
        }
        return;
      }

      setConfirmation({
        bookingCode: data.bookingCode,
        accessPin: data.accessPin,
        plateNumber: data.plateNumber,
        customerName: data.customerName,
        motorcycleLabel: data.motorcycleLabel,
        scheduledDate: scheduledDate || serverToday,
        scheduledTime: activeSlotInfo.time,
        estimatedEndTime: data.estimatedEndTime || activeSlotInfo.estimatedEndTime,
        selectedPackageNames: Array.isArray(data.selectedPackageNames)
          ? data.selectedPackageNames
          : selectedPackages.map((p) => p.package_name),
        totalDurationMinutes: Number(data.totalDurationMinutes) || totalDurationMinutes,
        estimatedTotalIdr: Number(data.estimatedTotalIdr) || totalBasePrice,
      });
    } catch {
      setError("Terjadi gangguan koneksi saat mengirim data booking.");
    } finally {
      setLoading(false);
    }
  }

  async function copyValue(key: string, val: string) {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  }

  const previewPlate = plateNumber.trim() || "B 4123 TZX";
  const previewMotor = `${brand} ${modelName.trim() || "Vario 160 ABS"}`;
  const previewOdometer = Number(currentOdometer) > 0 ? `${formatNumberId(Number(currentOdometer))} km` : "Belum diisi";

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--fg-ink)]">
      {/* Navbar with Precision Wrench BrandMark */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href="/beranda"
            className="inline-flex items-center gap-2.5 text-[17px] font-semibold tracking-tight text-[var(--fg-ink)]"
          >
            <BrandMark size={32} />
            <span>BengkelPro</span>
          </Link>

          <div className="flex items-center gap-5 text-xs">
            <Link href="/beranda" className="text-[var(--fg-sec)] hover:text-[var(--fg-ink)]">
              Beranda
            </Link>
            <Link
              href="/pelanggan"
              className="border border-[var(--border-strong)] px-3 py-1.5 font-medium text-[var(--fg-ink)] hover:bg-[var(--bg-raised)]"
            >
              Portal pelanggan
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        {confirmation ? (
          <div className="mx-auto max-w-2xl border border-[var(--border-hairline)] bg-white p-6 sm:p-8">
            <p className="text-xs font-medium text-[var(--status-ready-fg)]">
              Booking tercatat · Sudah Dipesan
            </p>
            <h1 className="mt-2 text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
              Tiket antrean & PIN akses siap digunakan
            </h1>
            <p className="mt-2 text-sm text-[var(--fg-sec)]">
              Gunakan nomor polisi dan PIN 4 digit di bawah ini untuk mengonfirmasi kehadiran (H-1
              atau H-2 jam), membatalkan jika berhalangan, serta memantau progres servis dari
              ponsel.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-6 border-y border-[var(--border-hairline)] py-6">
              <LicensePlate plate={confirmation.plateNumber} />
              <div className="grid flex-1 grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs text-[var(--fg-muted)]">Kode booking</span>
                  <span className="mt-1 block text-base font-medium text-[var(--fg-ink)]">
                    {confirmation.bookingCode}
                  </span>
                </div>
                <div>
                  <span className="block text-xs text-[var(--fg-muted)]">PIN 4 digit</span>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="tabular-nums text-base font-semibold tracking-widest text-[var(--accent-brake)]">
                      {confirmation.accessPin}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue("pin", confirmation.accessPin)}
                      className="border border-[var(--border-hairline)] p-1 text-[var(--fg-sec)] hover:bg-[var(--bg-canvas)]"
                      aria-label="Salin PIN"
                    >
                      {copiedKey === "pin" ? (
                        <Check className="h-3.5 w-3.5 text-[var(--status-ready-fg)]" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fg-muted)]">Pemilik</span>
                <span className="font-medium text-[var(--fg-ink)]">{confirmation.customerName}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fg-muted)]">Kendaraan</span>
                <span className="font-medium text-[var(--fg-ink)]">{confirmation.motorcycleLabel}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fg-muted)]">Paket dipilih</span>
                <span className="text-right font-medium text-[var(--fg-ink)]">
                  {confirmation.selectedPackageNames.join(" + ")}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[var(--fg-muted)]">Jadwal & estimasi selesai</span>
                <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                  {confirmation.scheduledDate}, {confirmation.scheduledTime} sampai{" "}
                  {confirmation.estimatedEndTime} WIB ({formatDurationId(confirmation.totalDurationMinutes)})
                </span>
              </div>
              <div className="flex justify-between gap-4 border-t border-[var(--border-hairline)] pt-2.5">
                <span className="text-[var(--fg-muted)]">Estimasi biaya jasa</span>
                <span className="tabular-nums font-semibold text-[var(--fg-ink)]">
                  {formatRupiah(confirmation.estimatedTotalIdr)}
                </span>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/pelanggan?plate=${encodeURIComponent(confirmation.plateNumber)}&pin=${encodeURIComponent(confirmation.accessPin)}`}
                className="flex-1 bg-[var(--accent-brake)] px-5 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)]"
              >
                Buka portal pelanggan
              </Link>
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  if (scheduledDate) handleDateChange(scheduledDate);
                }}
                className="border border-[var(--border-strong)] bg-white px-5 py-3 text-sm font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-canvas)]"
              >
                Buat booking lain
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
            <div className="border border-[var(--border-hairline)] bg-white p-6 sm:p-8 lg:col-span-8">
              <div className="flex flex-col gap-3 border-b border-[var(--border-hairline)] pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="text-2xl font-medium tracking-tight text-[var(--fg-ink)]">
                    Pendaftaran booking servis
                  </h1>
                  <p className="mt-1 text-sm text-[var(--fg-sec)]">
                    Isi data kendaraan, pilih satu atau beberapa paket servis, lalu tentukan jam
                    kedatangan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleFillSample}
                  className="shrink-0 border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--fg-ink)] transition-colors hover:bg-[var(--bg-raised)]"
                >
                  Isi data contoh
                </button>
              </div>

              {error && (
                <div className="mt-5 flex items-start gap-2.5 border border-red-300 bg-[var(--alert-brake-bg)] px-4 py-3 text-sm text-[var(--alert-brake-fg)]">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.5} />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-6">
                <div>
                  <h2 className="text-sm font-medium text-[var(--fg-ink)]">Identitas pemilik</h2>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Nama lengkap
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Fajar Nugraha"
                        className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Nomor WhatsApp / telepon
                      </label>
                      <input
                        type="tel"
                        required
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value)}
                        placeholder="080000000299"
                        className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-[var(--border-hairline)] pt-6">
                  <h2 className="text-sm font-medium text-[var(--fg-ink)]">Detail sepeda motor</h2>
                  <div className="mt-3 grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Nomor polisi
                      </label>
                      <input
                        type="text"
                        required
                        value={plateNumber}
                        onChange={(e) => setPlateNumber(e.target.value.toUpperCase())}
                        placeholder="B 4123 TZX"
                        className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm font-medium uppercase outline-none focus:border-[var(--fg-ink)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">Merek</label>
                      <select
                        value={brand}
                        onChange={(e) => setBrand(e.target.value)}
                        className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      >
                        <option value="Honda">Honda</option>
                        <option value="Yamaha">Yamaha</option>
                        <option value="Suzuki">Suzuki</option>
                        <option value="Vespa">Vespa</option>
                        <option value="Kawasaki">Kawasaki</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Model motor
                      </label>
                      <input
                        type="text"
                        required
                        value={modelName}
                        onChange={(e) => setModelName(e.target.value)}
                        placeholder="Vario 160 / NMAX 155"
                        className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Jenis motor
                      </label>
                      <select
                        value={vehicleType}
                        onChange={(e) => setVehicleType(e.target.value)}
                        className="w-full border border-[var(--border-strong)] bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      >
                        <option value="Matic">Matic</option>
                        <option value="Bebek">Bebek</option>
                        <option value="Sport">Sport</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Tahun / CC
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          value={productionYear}
                          onChange={(e) => setProductionYear(e.target.value)}
                          placeholder="2023"
                          className="w-full border border-[var(--border-strong)] px-3 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                        />
                        <input
                          type="number"
                          value={engineCc}
                          onChange={(e) => setEngineCc(e.target.value)}
                          placeholder="150"
                          className="w-full border border-[var(--border-strong)] px-3 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Odometer saat ini (km)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={currentOdometer}
                        onChange={(e) => setCurrentOdometer(e.target.value)}
                        placeholder="12500"
                        className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Multi-Package Selector & Dynamic Capacity Schedule */}
                <div className="border-t border-[var(--border-hairline)] pt-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-sm font-medium text-[var(--fg-ink)]">
                      Paket perawatan & jadwal
                    </h2>
                    <span className="text-xs text-[var(--fg-muted)]">
                      Bisa pilih lebih dari 1 paket ({selectedPackages.length} dipilih ·{" "}
                      {formatDurationId(totalDurationMinutes)})
                    </span>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {packages.map((pkg) => {
                      const active = selectedPackageIds.includes(pkg.id);
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => togglePackage(pkg.id)}
                          aria-pressed={active}
                          className={`flex flex-col border p-4 text-left transition-colors ${
                            active
                              ? "border-[var(--fg-ink)] bg-[var(--bg-canvas)]"
                              : "border-[var(--border-hairline)] bg-white hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-medium text-[var(--fg-ink)]">
                              {pkg.package_name}
                            </span>
                            <span className="tabular-nums text-xs font-medium text-[var(--fg-ink)]">
                              {formatRupiah(pkg.base_price)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[var(--fg-muted)]">
                            {formatCategoryLabel(pkg.category)} · estimasi{" "}
                            {pkg.estimated_duration_minutes} menit
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 grid gap-4 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                        Tanggal kedatangan
                      </label>
                      <input
                        type="date"
                        required
                        min={serverToday || undefined}
                        value={scheduledDate}
                        onChange={(e) => handleDateChange(e.target.value)}
                        className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                      />
                      <p className="mt-2 text-xs text-[var(--fg-muted)]">
                        Mekanik aktif bertugas: {activeMechanicsCount} pit · Tutup{" "}
                        {WORKSHOP_CLOSE_LABEL} WIB
                      </p>
                    </div>

                    <div className="sm:col-span-8">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label className="block text-xs text-[var(--fg-sec)]">
                          Jam kedatangan (WIB)
                        </label>
                        {loadingSlots && (
                          <span className="text-xs text-[var(--fg-muted)]">
                            Memeriksa kapasitas pit...
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {evaluatedSlots.map((slot) => {
                          const isSelected = scheduledTime === slot.time && slot.available;
                          let subLabel = `Sisa ${slot.remainingPits} pit`;
                          if (slot.status === "EXCEEDS_CLOSING") subLabel = `Lewat ${WORKSHOP_CLOSE_LABEL}`;
                          else if (slot.status === "FULL") subLabel = "Penuh";
                          else if (slot.status === "NO_MECHANIC") subLabel = "Tutup";

                          return (
                            <button
                              key={slot.time}
                              type="button"
                              disabled={!slot.available}
                              title={slot.reason || `Estimasi selesai ${slot.estimatedEndTime} WIB`}
                              onClick={() => {
                                setScheduledTime(slot.time);
                                setSlotNotice(null);
                                setError(null);
                              }}
                              className={`flex flex-col items-center justify-center border px-2 py-2.5 transition-colors ${
                                !slot.available
                                  ? "cursor-not-allowed border-[var(--border-hairline)] bg-[var(--bg-raised)] text-[var(--fg-muted)] opacity-60"
                                  : isSelected
                                    ? "border-[var(--fg-ink)] bg-[var(--fg-ink)] text-white"
                                    : "border-[var(--border-strong)] bg-white text-[var(--fg-ink)] hover:bg-[var(--bg-canvas)]"
                              }`}
                            >
                              <span className="tabular-nums text-xs font-medium">{slot.time}</span>
                              <span
                                className={`mt-0.5 text-[11px] ${
                                  isSelected
                                    ? "text-neutral-300"
                                    : !slot.available
                                      ? "text-[var(--fg-muted)]"
                                      : "text-[var(--fg-muted)]"
                                }`}
                              >
                                {subLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {slotNotice && (
                        <p className="mt-2.5 border border-[var(--border-hairline)] bg-[var(--bg-canvas)] px-3 py-2 text-xs text-[var(--fg-sec)]">
                          {slotNotice}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-5">
                    <label className="mb-1.5 block text-xs text-[var(--fg-sec)]">
                      Keluhan awal / catatan untuk mekanik (opsional)
                    </label>
                    <textarea
                      rows={3}
                      value={complaintNotes}
                      onChange={(e) => setComplaintNotes(e.target.value)}
                      placeholder="Ceritakan gejala yang terasa saat berkendara."
                      className="w-full border border-[var(--border-strong)] px-3.5 py-2.5 text-sm outline-none focus:border-[var(--fg-ink)]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !activeSlotInfo || selectedPackages.length === 0}
                  className="w-full bg-[var(--accent-brake)] px-6 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-brake-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Menerbitkan tiket booking..." : "Konfirmasi booking & terbitkan PIN"}
                </button>
              </form>
            </div>

            {/* Point 2: Live Pratinjau Tiket Booking + 3 Langkah Kedatangan */}
            <aside className="space-y-6 lg:col-span-4">
              <div className="border border-[var(--border-hairline)] bg-white">
                <img
                  src="/images/workshop-pit-inspection.jpg"
                  alt="Inspeksi kendaraan BengkelPro"
                  className="aspect-[16/10] w-full object-cover"
                />

                <div className="p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-medium text-[var(--fg-ink)]">
                      Pratinjau tiket booking
                    </h2>
                    <span className="text-xs text-[var(--fg-muted)]">
                      {activeMechanicsCount} pit aktif
                    </span>
                  </div>

                  {/* Live License Plate & Vehicle Identity */}
                  <div className="mt-4 flex items-center gap-4 border-y border-[var(--border-hairline)] py-4">
                    <LicensePlate plate={previewPlate} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--fg-ink)]">
                        {previewMotor}
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                        {vehicleType} · {productionYear || "2023"} · {engineCc || "150"} cc
                      </p>
                      <p className="mt-0.5 text-xs text-[var(--fg-muted)]">
                        Odometer: {previewOdometer}
                      </p>
                    </div>
                  </div>

                  {/* Live Schedule Readout */}
                  <div className="mt-4 space-y-2 border-b border-[var(--border-hairline)] pb-4 text-xs">
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--fg-muted)]">Pemilik</span>
                      <span className="truncate font-medium text-[var(--fg-ink)]">
                        {fullName.trim() || "Belum diisi"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--fg-muted)]">Tanggal</span>
                      <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                        {scheduledDate || serverToday || "-"}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-[var(--fg-muted)]">Estimasi waktu pit</span>
                      <span className="tabular-nums font-medium text-[var(--fg-ink)]">
                        {activeSlotInfo
                          ? `${activeSlotInfo.time} sampai ${activeSlotInfo.estimatedEndTime} WIB`
                          : "Pilih jam tersedia"}
                      </span>
                    </div>
                  </div>

                  {/* Live Selected Packages Breakdown */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-[var(--fg-muted)]">
                      <span>Rincian paket ({selectedPackages.length})</span>
                      <span className="tabular-nums">{formatDurationId(totalDurationMinutes)}</span>
                    </div>

                    {selectedPackages.length > 0 ? (
                      <div className="mt-3 space-y-2.5 text-sm">
                        {selectedPackages.map((pkg) => (
                          <div key={pkg.id} className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-[var(--fg-ink)]">
                                {pkg.package_name}
                              </p>
                              <p className="text-[11px] text-[var(--fg-muted)]">
                                {pkg.estimated_duration_minutes} menit
                              </p>
                            </div>
                            <span className="tabular-nums shrink-0 text-xs font-medium text-[var(--fg-ink)]">
                              {formatRupiah(pkg.base_price)}
                            </span>
                          </div>
                        ))}

                        <div className="flex justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                          <span className="text-sm font-medium text-[var(--fg-ink)]">
                            Estimasi jasa awal
                          </span>
                          <span className="tabular-nums text-base font-semibold text-[var(--fg-ink)]">
                            {formatRupiah(totalBasePrice)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-[var(--fg-muted)]">
                        Pilih minimal 1 paket servis untuk menghitung durasi dan tarif jasa.
                      </p>
                    )}
                  </div>

                  <p className="mt-5 border-t border-[var(--border-hairline)] pt-4 text-xs leading-relaxed text-[var(--fg-sec)]">
                    Pembayaran dilakukan di kasir setelah motor selesai dikerjakan dan lulus uji
                    jalan. Tidak ada biaya pendaftaran booking.
                  </p>
                </div>
              </div>

              {/* Balanced 3-Step Arrival Guide */}
              <div className="border border-[var(--border-hairline)] bg-white p-6">
                <h3 className="text-sm font-medium text-[var(--fg-ink)]">
                  Alur setelah booking terkonfirmasi
                </h3>
                <ol className="mt-4 divide-y divide-[var(--border-hairline)] text-xs">
                  <li className="pb-3">
                    <p className="font-medium text-[var(--fg-ink)]">
                      1. Datang sesuai jadwal & tunjukkan pelat nomor
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--fg-sec)]">
                      Service Advisor langsung menerbitkan SPK prioritas tanpa antre pendaftaran
                      ulang.
                    </p>
                  </li>
                  <li className="py-3">
                    <p className="font-medium text-[var(--fg-ink)]">
                      2. Inspeksi fisik 9 titik bersama Advisor
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--fg-sec)]">
                      Kondisi bodi, oli, rem, dan aki dicatat sebelum motor naik lift mekanik.
                    </p>
                  </li>
                  <li className="pt-3">
                    <p className="font-medium text-[var(--fg-ink)]">
                      3. Pantau progres & setujui part lewat PIN 4 digit
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--fg-sec)]">
                      Setiap temuan suku cadang aus dikirim beserta foto aktual ke Portal Pelanggan
                      sebelum dipasang.
                    </p>
                  </li>
                </ol>
              </div>
            </aside>
          </div>
        )}
      </main>

      <SiteFooter compact />
    </div>
  );
}
