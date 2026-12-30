import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const itemId = String(body.itemId ?? "").trim();
    const staffName = String(body.staffName ?? "Staf Gudang").trim();

    if (!itemId) {
      return NextResponse.json(
        { error: "ID permintaan suku cadang tidak valid." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: item, error: fetchErr } = await supabase
      .from("work_order_parts")
      .select(
        `
        *,
        spare_parts(id, sku, part_name, current_stock, minimum_stock, rack_location, unit),
        work_orders(id, spk_number, assigned_pit)
      `
      )
      .eq("id", itemId)
      .maybeSingle();

    if (fetchErr || !item) {
      return NextResponse.json(
        { error: "Permintaan suku cadang tidak ditemukan." },
        { status: 404 }
      );
    }

    if (item.status !== "REQUESTED") {
      return NextResponse.json(
        { error: "Permintaan suku cadang ini sudah diserahkan atau belum disetujui pelanggan." },
        { status: 409 }
      );
    }

    const part = Array.isArray(item.spare_parts) ? item.spare_parts[0] : item.spare_parts;
    const wo = Array.isArray(item.work_orders) ? item.work_orders[0] : item.work_orders;

    if (!part) {
      return NextResponse.json(
        { error: "Master suku cadang terkait tidak ditemukan." },
        { status: 404 }
      );
    }

    const currentStock = Number(part.current_stock);
    const qty = Number(item.quantity);

    if (currentStock < qty) {
      return NextResponse.json(
        {
          error: `Stok fisik ${part.part_name} tidak mencukupi (tersisa ${currentStock} ${part.unit}). Lakukan restock terlebih dahulu.`,
        },
        { status: 409 }
      );
    }

    const nextStock = currentStock - qty;
    const nowIso = new Date().toISOString();

    const { error: stockErr } = await supabase
      .from("spare_parts")
      .update({
        current_stock: nextStock,
        updated_at: nowIso,
      })
      .eq("id", part.id);

    if (stockErr) {
      return NextResponse.json({ error: stockErr.message }, { status: 500 });
    }

    const { data: updatedItem, error: updErr } = await supabase
      .from("work_order_parts")
      .update({
        status: "ISSUED",
        issued_at: nowIso,
      })
      .eq("id", itemId)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Gudang Suku Cadang",
      actorName: staffName,
      actionType: "PARTS_ISSUED",
      summary: `Menyerahkan ${part.part_name} (${qty} ${part.unit}) dari Rak ${part.rack_location} ke ${wo?.assigned_pit ?? "Pit"} (${wo?.spk_number ?? "SPK"}). Sisa stok: ${nextStock} ${part.unit}.`,
    });

    return NextResponse.json({
      item: updatedItem,
      remainingStock: nextStock,
      isLowStock: nextStock <= Number(part.minimum_stock),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyerahkan suku cadang" },
      { status: 500 }
    );
  }
}
