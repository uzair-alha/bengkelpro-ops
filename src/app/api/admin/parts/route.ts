import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function GET() {
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from("spare_parts")
    .select("*")
    .order("part_name", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ parts: data ?? [] });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const sku = String(body.sku ?? "").trim().toUpperCase();
    const partName = String(body.part_name ?? "").trim();
    const category = String(body.category ?? "Suku Cadang").trim();
    const rackLocation = String(body.rack_location ?? "A-01").trim().toUpperCase();
    const costPrice = Math.max(0, Number(body.cost_price) || 0);
    const sellingPrice = Math.max(0, Number(body.selling_price) || 0);
    const currentStock = Math.max(0, Number(body.current_stock) || 0);
    const minimumStock = Math.max(1, Number(body.minimum_stock) || 5);
    const unit = String(body.unit ?? "PCS").trim().toUpperCase();
    const photoUrl = String(body.photo_url ?? "").trim() || null;
    const actorName = String(body.actorName ?? "Admin & Kasir").trim();

    if (!sku || !partName || sellingPrice <= 0) {
      return NextResponse.json(
        { error: "SKU, nama suku cadang, dan harga jual wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const { data, error } = await supabase
      .from("spare_parts")
      .insert({
        sku,
        part_name: partName,
        category,
        rack_location: rackLocation,
        cost_price: costPrice,
        selling_price: sellingPrice,
        current_stock: currentStock,
        minimum_stock: minimumStock,
        unit,
        photo_url: photoUrl,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: `SKU ${sku} sudah terdaftar di master gudang.` },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "PART_CREATED",
      summary: `Menambahkan master suku cadang ${partName} (${sku}) pada Rak ${rackLocation}, stok awal ${currentStock} ${unit}.`,
    });

    return NextResponse.json({ part: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menambahkan suku cadang" },
      { status: 500 }
    );
  }
}
