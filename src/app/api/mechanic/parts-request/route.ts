import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const workOrderId = String(body.workOrderId ?? "").trim();
    const sparePartId = String(body.sparePartId ?? "").trim();
    const quantity = Math.max(1, Number(body.quantity) || 1);
    const reasonNotes = String(body.reasonNotes ?? "").trim();
    const wornPhotoUrl = String(body.wornPhotoUrl ?? "").trim() || null;
    const requestedBy = body.requestedBy ? String(body.requestedBy).trim() : null;
    const mechanicName = String(body.mechanicName ?? "Mekanik Pit").trim();
    const requireApproval = body.requireApproval !== false;

    if (!workOrderId || !sparePartId || !reasonNotes) {
      return NextResponse.json(
        { error: "Pilih suku cadang dan tuliskan alasan teknis penggantian komponen." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const [woRes, partRes] = await Promise.all([
      supabase
        .from("work_orders")
        .select("id, spk_number, assigned_pit")
        .eq("id", workOrderId)
        .maybeSingle(),
      supabase
        .from("spare_parts")
        .select("id, part_name, selling_price, current_stock")
        .eq("id", sparePartId)
        .maybeSingle(),
    ]);

    if (!woRes.data || !partRes.data) {
      return NextResponse.json(
        { error: "SPK atau suku cadang tidak ditemukan." },
        { status: 404 }
      );
    }

    if (partRes.data.current_stock < quantity) {
      return NextResponse.json(
        {
          error: `Stok gudang untuk ${partRes.data.part_name} hanya tersisa ${partRes.data.current_stock} unit.`,
        },
        { status: 409 }
      );
    }

    const status = requireApproval ? "PENDING_APPROVAL" : "REQUESTED";

    const { data: item, error } = await supabase
      .from("work_order_parts")
      .insert({
        work_order_id: workOrderId,
        spare_part_id: sparePartId,
        quantity,
        unit_price: partRes.data.selling_price,
        status,
        worn_photo_url: wornPhotoUrl,
        reason_notes: reasonNotes,
        requested_by: requestedBy,
      })
      .select("*")
      .single();

    if (error || !item) {
      return NextResponse.json(
        { error: error?.message || "Gagal mengajukan suku cadang" },
        { status: 500 }
      );
    }

    await logActivity({
      actorRole: "Mekanik Pit",
      actorName: mechanicName,
      actionType: "PARTS_REQUESTED",
      summary: `Mengajukan ${partRes.data.part_name} (${quantity} unit) untuk ${woRes.data.spk_number} (${woRes.data.assigned_pit}): ${reasonNotes}`,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengajukan suku cadang" },
      { status: 500 }
    );
  }
}
