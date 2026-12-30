import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { generatePin4, logActivity } from "@/lib/server-helpers";
import { getJakartaDateString, normalizePlate } from "@/lib/types";
import {
  ACTIVE_BOOKING_STATUSES,
  evaluateSlotAvailability,
  ExistingBookingInterval,
  parseTimeToMinutes,
  WORKSHOP_CLOSE_LABEL,
} from "@/lib/booking-schedule";

async function loadDayCapacity(
  supabase: ReturnType<typeof createServerSupabase>,
  targetDate: string,
  packageDurationMap: Map<string, number>
): Promise<{ activeMechanicsCount: number; bookedIntervals: ExistingBookingInterval[] }> {
  const [mechRes, bookRes] = await Promise.all([
    supabase
      .from("users")
      .select("id")
      .eq("role", "MECHANIC")
      .eq("is_active", true),
    supabase
      .from("bookings")
      .select("booking_code, scheduled_time, service_package_id, total_duration_minutes, status")
      .eq("scheduled_date", targetDate)
      .in("status", ACTIVE_BOOKING_STATUSES),
  ]);

  const activeMechanicsCount = (mechRes.data ?? []).length;
  const bookedIntervals: ExistingBookingInterval[] = [];

  for (const row of bookRes.data ?? []) {
    const startMin = parseTimeToMinutes(row.scheduled_time);
    if (startMin === null) continue;
    const fallbackDuration = row.service_package_id
      ? packageDurationMap.get(String(row.service_package_id)) ?? 45
      : 45;
    const duration =
      Number(row.total_duration_minutes) > 0
        ? Number(row.total_duration_minutes)
        : fallbackDuration;
    bookedIntervals.push({
      bookingCode: row.booking_code,
      startMin,
      endMin: startMin + duration,
    });
  }

  return { activeMechanicsCount, bookedIntervals };
}

export async function GET(req: NextRequest) {
  try {
    const supabase = createServerSupabase();
    const serverToday = getJakartaDateString();
    const requestedDate = req.nextUrl.searchParams.get("date")?.trim();
    const targetDate =
      requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : serverToday;

    const { data: packages, error } = await supabase
      .from("service_packages")
      .select("*")
      .eq("is_active", true)
      .order("base_price", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const pkgList = packages ?? [];
    const durationMap = new Map<string, number>();
    for (const p of pkgList) {
      durationMap.set(String(p.id), Number(p.estimated_duration_minutes) || 45);
    }

    const { activeMechanicsCount, bookedIntervals } = await loadDayCapacity(
      supabase,
      targetDate,
      durationMap
    );

    return NextResponse.json({
      serverToday,
      targetDate,
      closeTime: WORKSHOP_CLOSE_LABEL,
      activeMechanicsCount,
      bookedIntervals,
      packages: pkgList,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat paket servis" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName ?? "").trim();
    const phoneNumber = String(body.phoneNumber ?? "").trim();
    const email = String(body.email ?? "").trim() || null;
    const plateNumber = normalizePlate(String(body.plateNumber ?? ""));
    const brand = String(body.brand ?? "").trim();
    const modelName = String(body.modelName ?? "").trim();
    const vehicleType = String(body.vehicleType ?? "Matic").trim() || "Matic";
    const productionYear = Number(body.productionYear) || 2023;
    const engineCc = Number(body.engineCc) || 125;
    const currentOdometer = Math.max(0, Number(body.currentOdometer) || 0);
    const scheduledDate = String(body.scheduledDate ?? getJakartaDateString()).trim();
    const scheduledTime = String(body.scheduledTime ?? "").trim();
    const complaintNotes = String(body.complaintNotes ?? "").trim() || null;

    // Support both multi-package array and legacy single package ID
    const rawIds: string[] = Array.isArray(body.servicePackageIds)
      ? body.servicePackageIds.map((id: unknown) => String(id).trim()).filter(Boolean)
      : body.servicePackageId
        ? [String(body.servicePackageId).trim()]
        : [];
    const uniquePackageIds = Array.from(new Set(rawIds));

    if (!fullName || !phoneNumber || !plateNumber || !brand || !modelName) {
      return NextResponse.json(
        { error: "Mohon lengkapi nama, nomor telepon, nomor polisi, merek, dan tipe motor." },
        { status: 400 }
      );
    }

    if (uniquePackageIds.length === 0) {
      return NextResponse.json(
        { error: "Pilih minimal 1 paket servis terlebih dahulu." },
        { status: 400 }
      );
    }

    if (!scheduledTime || parseTimeToMinutes(scheduledTime) === null) {
      return NextResponse.json(
        { error: "Pilih jam kedatangan yang tersedia terlebih dahulu." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    // Fetch all active packages to validate selection and compute authoritative duration & total fee
    const { data: activePackages, error: pkgErr } = await supabase
      .from("service_packages")
      .select("id, package_name, base_price, estimated_duration_minutes")
      .eq("is_active", true);

    if (pkgErr || !activePackages) {
      return NextResponse.json(
        { error: pkgErr?.message || "Gagal memverifikasi paket servis." },
        { status: 500 }
      );
    }

    const durationMap = new Map<string, number>();
    for (const p of activePackages) {
      durationMap.set(String(p.id), Number(p.estimated_duration_minutes) || 45);
    }

    const selectedPackages = activePackages.filter((p) => uniquePackageIds.includes(String(p.id)));
    if (selectedPackages.length === 0) {
      return NextResponse.json(
        { error: "Paket servis yang dipilih tidak ditemukan atau sudah tidak aktif." },
        { status: 400 }
      );
    }

    const totalDurationMinutes = selectedPackages.reduce(
      (sum, p) => sum + (Number(p.estimated_duration_minutes) || 45),
      0
    );
    const estimatedTotalIdr = selectedPackages.reduce(
      (sum, p) => sum + (Number(p.base_price) || 0),
      0
    );
    const primaryPackageId = String(selectedPackages[0].id);
    const selectedPackageIds = selectedPackages.map((p) => String(p.id));
    const selectedPackageNames = selectedPackages.map((p) => p.package_name);

    // Authoritative server-side capacity, closing-time (18:00), and interval-overlap validation
    const { activeMechanicsCount, bookedIntervals } = await loadDayCapacity(
      supabase,
      scheduledDate,
      durationMap
    );

    const slotCheck = evaluateSlotAvailability(
      scheduledTime,
      totalDurationMinutes,
      activeMechanicsCount,
      bookedIntervals
    );

    if (!slotCheck.available) {
      let message = "Slot jam kedatangan tidak tersedia. Silakan pilih jam lain.";
      if (slotCheck.status === "NO_MECHANIC") {
        message = "Saat ini tidak ada mekanik aktif yang bertugas untuk menerima booking.";
      } else if (slotCheck.status === "EXCEEDS_CLOSING") {
        message = `Total pengerjaan ${totalDurationMinutes} menit pada pukul ${scheduledTime} WIB melewati jam tutup bengkel ${WORKSHOP_CLOSE_LABEL} WIB. Pilih jam lebih awal atau kurangi paket.`;
      } else if (slotCheck.status === "FULL") {
        message = `Semua pit mekanik aktif (${activeMechanicsCount} pit) sudah penuh pada pukul ${scheduledTime} WIB untuk durasi ${totalDurationMinutes} menit. Silakan pilih jam lain.`;
      }
      return NextResponse.json({ error: message }, { status: 409 });
    }

    // Check if motorcycle already exists
    const { data: existingMoto } = await supabase
      .from("motorcycles")
      .select("id, customer_id, access_pin, plate_number, brand, model_name")
      .eq("plate_number", plateNumber)
      .maybeSingle();

    let customerId: string;
    let motorcycleId: string;
    let accessPin: string;

    if (existingMoto) {
      customerId = existingMoto.customer_id;
      motorcycleId = existingMoto.id;
      accessPin = existingMoto.access_pin;

      if (currentOdometer > 0) {
        await supabase
          .from("motorcycles")
          .update({
            current_odometer: currentOdometer,
            updated_at: new Date().toISOString(),
          })
          .eq("id", motorcycleId);
      }
    } else {
      const { data: newCust, error: custErr } = await supabase
        .from("customers")
        .insert({
          full_name: fullName,
          phone_number: phoneNumber,
          email,
        })
        .select("id")
        .single();

      if (custErr || !newCust) {
        return NextResponse.json(
          { error: custErr?.message || "Gagal mendaftarkan data pelanggan" },
          { status: 500 }
        );
      }

      customerId = newCust.id;
      accessPin = generatePin4();

      const { data: newMoto, error: motoErr } = await supabase
        .from("motorcycles")
        .insert({
          customer_id: customerId,
          plate_number: plateNumber,
          brand,
          model_name: modelName,
          vehicle_type: vehicleType,
          production_year: productionYear,
          engine_cc: engineCc,
          current_odometer: currentOdometer,
          access_pin: accessPin,
        })
        .select("id")
        .single();

      if (motoErr || !newMoto) {
        return NextResponse.json(
          { error: motoErr?.message || "Gagal mendaftarkan data kendaraan" },
          { status: 500 }
        );
      }
      motorcycleId = newMoto.id;
    }

    const { data: bookingCodeData, error: rpcErr } = await supabase.rpc(
      "next_booking_number"
    );
    const bookingCode =
      !rpcErr && bookingCodeData
        ? String(bookingCodeData)
        : `BK-2026-${Math.floor(1000 + Math.random() * 8999)}`;

    const { data: booking, error: bookErr } = await supabase
      .from("bookings")
      .insert({
        booking_code: bookingCode,
        customer_id: customerId,
        motorcycle_id: motorcycleId,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        service_package_id: primaryPackageId,
        selected_package_ids: selectedPackageIds,
        total_duration_minutes: totalDurationMinutes,
        estimated_total_idr: estimatedTotalIdr,
        complaint_notes: complaintNotes,
        status: "BOOKED",
      })
      .select("*")
      .single();

    if (bookErr || !booking) {
      return NextResponse.json(
        { error: bookErr?.message || "Gagal membuat jadwal booking" },
        { status: 500 }
      );
    }

    await logActivity({
      actorRole: "Pelanggan",
      actorName: fullName,
      actionType: "BOOKING_CREATED",
      summary: `Booking online ${bookingCode} untuk ${brand} ${modelName} (${plateNumber}) jadwal ${scheduledDate} pukul ${scheduledTime}-${slotCheck.estimatedEndTime} WIB (${selectedPackageNames.join(" + ")}).`,
    });

    return NextResponse.json(
      {
        booking,
        bookingCode,
        accessPin,
        plateNumber,
        customerName: fullName,
        motorcycleLabel: `${brand} ${modelName}`,
        selectedPackageNames,
        totalDurationMinutes,
        estimatedTotalIdr,
        estimatedEndTime: slotCheck.estimatedEndTime,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Terjadi kesalahan saat memproses booking" },
      { status: 500 }
    );
  }
}
