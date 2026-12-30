import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";
import { BookingStatus, isBookingActionable } from "@/lib/booking-schedule";

type BookingAction = "CONFIRM" | "REQUEST_CONFIRMATION" | "CANCEL" | "MARK_NO_SHOW";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const action = String(body.action ?? "").trim().toUpperCase() as BookingAction;
    const actorRole = String(body.actorRole ?? "Pelanggan").trim();
    const actorName = String(body.actorName ?? "Pelanggan").trim();
    const reason = String(body.reason ?? "").trim() || null;

    if (!id || !["CONFIRM", "REQUEST_CONFIRMATION", "CANCEL", "MARK_NO_SHOW"].includes(action)) {
      return NextResponse.json(
        { error: "Aksi perubahan status booking tidak valid." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: existing, error: fetchErr } = await supabase
      .from("bookings")
      .select(
        "id, booking_code, status, scheduled_date, scheduled_time, motorcycles(plate_number, brand, model_name)"
      )
      .eq("id", id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Data booking tidak ditemukan." }, { status: 404 });
    }

    if (!isBookingActionable(existing.status)) {
      return NextResponse.json(
        { error: "Status booking ini sudah final dan tidak dapat diubah lagi." },
        { status: 409 }
      );
    }

    const nowIso = new Date().toISOString();
    let nextStatus: BookingStatus = existing.status as BookingStatus;
    const updates: Record<string, unknown> = {};
    let logType = "BOOKING_UPDATED";
    let logMsg = "";
    let responseMsg = "Status booking diperbarui.";

    const moto = Array.isArray(existing.motorcycles)
      ? existing.motorcycles[0]
      : existing.motorcycles;
    const plateLabel = moto?.plate_number ? ` (${moto.plate_number})` : "";

    if (action === "CONFIRM") {
      nextStatus = "CONFIRMED";
      updates.status = nextStatus;
      updates.confirmed_at = nowIso;
      logType = "BOOKING_CONFIRMED";
      logMsg = `Mengonfirmasi kehadiran booking ${existing.booking_code}${plateLabel} untuk ${existing.scheduled_date} pukul ${existing.scheduled_time}.`;
      responseMsg = "Kehadiran Anda telah dikonfirmasi. Slot pit siap sesuai jadwal.";
    } else if (action === "REQUEST_CONFIRMATION") {
      nextStatus = "AWAITING_CONFIRMATION";
      updates.status = nextStatus;
      logType = "BOOKING_REMINDER_SENT";
      logMsg = `Mengirim pengingat konfirmasi kehadiran untuk booking ${existing.booking_code}${plateLabel} (${existing.scheduled_date} ${existing.scheduled_time}).`;
      responseMsg = "Status diubah ke Menunggu Konfirmasi pelanggan.";
    } else if (action === "CANCEL") {
      nextStatus = "CANCELLED";
      updates.status = nextStatus;
      updates.cancelled_at = nowIso;
      updates.cancel_reason = reason || "Dibatalkan sebelum jadwal kedatangan";
      logType = "BOOKING_CANCELLED";
      logMsg = `Membatalkan booking ${existing.booking_code}${plateLabel}. Slot pit ${existing.scheduled_date} pukul ${existing.scheduled_time} otomatis dibuka kembali.`;
      responseMsg = "Booking berhasil dibatalkan dan slot pit dilepas kembali.";
    } else if (action === "MARK_NO_SHOW") {
      nextStatus = "NO_SHOW";
      updates.status = nextStatus;
      updates.cancelled_at = nowIso;
      updates.cancel_reason =
        reason || "Tidak hadir melewati batas toleransi 20 menit dari jadwal booking";
      logType = "BOOKING_NO_SHOW";
      logMsg = `Menandai booking ${existing.booking_code}${plateLabel} sebagai Tidak Hadir (No-Show). Slot pit dilepas untuk antrean berikutnya.`;
      responseMsg = "Booking ditandai Tidak Hadir (No-Show) dan slot pit dilepas.";
    }

    const { data: updated, error: updErr } = await supabase
      .from("bookings")
      .update(updates)
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    await logActivity({
      actorRole,
      actorName,
      actionType: logType,
      summary: logMsg,
    });

    return NextResponse.json({
      booking: updated,
      message: responseMsg,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui status booking" },
      { status: 500 }
    );
  }
}
