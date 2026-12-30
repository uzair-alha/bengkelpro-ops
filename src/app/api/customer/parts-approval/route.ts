import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawItemIds: string[] = Array.isArray(body.itemIds)
      ? body.itemIds.map((x: unknown) => String(x).trim()).filter(Boolean)
      : body.itemId
        ? [String(body.itemId).trim()]
        : [];
    const itemIds = Array.from(new Set(rawItemIds));
    const decision = String(body.decision ?? "").trim().toUpperCase();
    const customerName = String(body.customerName ?? "Pelanggan").trim();

    if (itemIds.length === 0 || !["APPROVED", "REJECTED"].includes(decision)) {
      return NextResponse.json(
        { error: "Parameter itemId/itemIds dan keputusan (APPROVED/REJECTED) diperlukan." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: existingRows, error: fetchErr } = await supabase
      .from("work_order_parts")
      .select(
        "id, status, quantity, unit_price, work_orders(spk_number), spare_parts(part_name)"
      )
      .in("id", itemIds);

    if (fetchErr || !existingRows || existingRows.length === 0) {
      return NextResponse.json(
        { error: "Data usulan suku cadang tidak ditemukan." },
        { status: 404 }
      );
    }

    const pendingRows = existingRows.filter((r) => r.status === "PENDING_APPROVAL");
    if (pendingRows.length === 0) {
      return NextResponse.json(
        { error: "Usulan suku cadang ini sudah diproses sebelumnya." },
        { status: 409 }
      );
    }

    const pendingIds = pendingRows.map((r) => r.id);
    // When customer approves, immediately move to REQUESTED so Warehouse receives it in queue
    const nextStatus = decision === "APPROVED" ? "REQUESTED" : "REJECTED";
    const nowIso = new Date().toISOString();

    const { data: updatedRows, error: updErr } = await supabase
      .from("work_order_parts")
      .update({
        status: nextStatus,
        approved_at: decision === "APPROVED" ? nowIso : null,
      })
      .in("id", pendingIds)
      .select("*");

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    const firstSpk = Array.isArray(pendingRows[0].work_orders)
      ? pendingRows[0].work_orders[0]
      : pendingRows[0].work_orders;
    const partNames = pendingRows.map((r) => {
      const partObj = Array.isArray(r.spare_parts) ? r.spare_parts[0] : r.spare_parts;
      return `${partObj?.part_name ?? "suku cadang"} (${r.quantity}x)`;
    });

    await logActivity({
      actorRole: "Pelanggan",
      actorName: customerName,
      actionType: decision === "APPROVED" ? "PARTS_APPROVED" : "PARTS_REJECTED",
      summary:
        decision === "APPROVED"
          ? `Menyetujui penggantian ${partNames.join(", ")} pada ${firstSpk?.spk_number ?? "SPK"}. Permintaan diteruskan ke Gudang.`
          : `Menolak penggantian ${partNames.join(", ")} pada ${firstSpk?.spk_number ?? "SPK"} dan mempertahankan komponen lama.`,
    });

    const isBatch = pendingRows.length > 1;
    return NextResponse.json({
      item: updatedRows?.[0] ?? null,
      items: updatedRows ?? [],
      message:
        decision === "APPROVED"
          ? isBatch
            ? `${pendingRows.length} suku cadang disetujui sekaligus. Semua permintaan otomatis diteruskan ke Gudang.`
            : "Penggantian suku cadang disetujui. Permintaan otomatis diteruskan ke Gudang Suku Cadang."
          : isBatch
            ? `${pendingRows.length} usulan suku cadang ditolak.`
            : "Usulan suku cadang ditolak. Mekanik akan melanjutkan servis tanpa penggantian komponen ini.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses persetujuan suku cadang" },
      { status: 500 }
    );
  }
}
