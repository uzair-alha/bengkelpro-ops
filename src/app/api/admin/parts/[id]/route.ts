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
    const actorName = String(body.actorName ?? "Admin & Kasir").trim();

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.sku !== undefined) patch.sku = String(body.sku).trim().toUpperCase();
    if (body.part_name !== undefined) patch.part_name = String(body.part_name).trim();
    if (body.category !== undefined) patch.category = String(body.category).trim();
    if (body.rack_location !== undefined)
      patch.rack_location = String(body.rack_location).trim().toUpperCase();
    if (body.cost_price !== undefined) patch.cost_price = Math.max(0, Number(body.cost_price));
    if (body.selling_price !== undefined)
      patch.selling_price = Math.max(0, Number(body.selling_price));
    if (body.current_stock !== undefined)
      patch.current_stock = Math.max(0, Number(body.current_stock));
    if (body.minimum_stock !== undefined)
      patch.minimum_stock = Math.max(1, Number(body.minimum_stock));
    if (body.unit !== undefined) patch.unit = String(body.unit).trim().toUpperCase();
    if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);

    const supabase = createServerSupabase();
    const { data, error } = await supabase
      .from("spare_parts")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "PART_UPDATED",
      summary: `Memperbarui master suku cadang ${data.part_name} (${data.sku}), harga jual Rp ${Number(data.selling_price).toLocaleString("id-ID")}.`,
    });

    return NextResponse.json({ part: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui suku cadang" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = createServerSupabase();

    const { count } = await supabase
      .from("work_order_parts")
      .select("id", { count: "exact", head: true })
      .eq("spare_part_id", id);

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Suku cadang ini tidak dapat dihapus karena sudah pernah digunakan dalam riwayat SPK. Nonaktifkan statusnya melalui tombol Edit.",
        },
        { status: 409 }
      );
    }

    const { data: deleted, error } = await supabase
      .from("spare_parts")
      .delete()
      .eq("id", id)
      .select("part_name, sku")
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 409 });

    const actorName = req.nextUrl.searchParams.get("actorName") || "Admin & Kasir";
    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "PART_DELETED",
      summary: `Menghapus suku cadang ${deleted?.part_name ?? id} (${deleted?.sku ?? ""}) dari katalog master.`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus suku cadang" },
      { status: 500 }
    );
  }
}
