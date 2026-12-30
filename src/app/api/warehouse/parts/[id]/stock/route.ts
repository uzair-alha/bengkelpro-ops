import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const addQuantity = Number(body.addQuantity ?? 0);
    const newCostPrice =
      body.costPrice !== undefined ? Number(body.costPrice) : undefined;
    const rackLocation =
      body.rackLocation !== undefined ? String(body.rackLocation).trim() : undefined;
    const staffName = String(body.staffName ?? "Staf Gudang").trim();
    const supplierNote = String(body.supplierNote ?? "").trim();

    if (!Number.isFinite(addQuantity) || addQuantity <= 0) {
      return NextResponse.json(
        { error: "Jumlah stok masuk harus lebih dari 0." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const { data: part, error: findErr } = await supabase
      .from("spare_parts")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !part) {
      return NextResponse.json(
        { error: "Suku cadang tidak ditemukan." },
        { status: 404 }
      );
    }

    const nextStock = Number(part.current_stock) + addQuantity;
    const patch: Record<string, unknown> = {
      current_stock: nextStock,
      updated_at: new Date().toISOString(),
    };
    if (newCostPrice !== undefined && Number.isFinite(newCostPrice) && newCostPrice > 0) {
      patch.cost_price = newCostPrice;
    }
    if (rackLocation) {
      patch.rack_location = rackLocation;
    }

    const { data: updated, error } = await supabase
      .from("spare_parts")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Gudang Suku Cadang",
      actorName: staffName,
      actionType: "STOCK_RESTOCKED",
      summary: `Menambah stok masuk ${part.part_name} sebanyak +${addQuantity} ${part.unit} (stok kini ${nextStock} ${part.unit})${supplierNote ? ` - ${supplierNote}` : ""}.`,
    });

    return NextResponse.json({ part: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui stok masuk" },
      { status: 500 }
    );
  }
}
