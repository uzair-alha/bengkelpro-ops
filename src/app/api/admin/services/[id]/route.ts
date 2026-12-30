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

    const patch: Record<string, unknown> = {};
    if (body.service_name !== undefined) patch.service_name = String(body.service_name).trim();
    if (body.category !== undefined) patch.category = String(body.category).trim();
    if (body.service_fee !== undefined) patch.service_fee = Math.max(0, Number(body.service_fee));
    if (body.duration_minutes !== undefined)
      patch.duration_minutes = Math.max(5, Number(body.duration_minutes));
    if (body.description !== undefined)
      patch.description = String(body.description ?? "").trim() || null;
    if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);

    const supabase = createServerSupabase();
    const { data, error } = await supabase
      .from("service_catalog")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "SERVICE_UPDATED",
      summary: `Memperbarui katalog jasa "${data.service_name}" (Rp ${Number(data.service_fee).toLocaleString("id-ID")}).`,
    });

    return NextResponse.json({ service: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengubah data jasa" },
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

    // Safe Foreign Key check
    const { count } = await supabase
      .from("work_order_services")
      .select("id", { count: "exact", head: true })
      .eq("service_id", id);

    if ((count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Jasa servis ini tidak dapat dihapus karena masih tercatat pada riwayat pengerjaan SPK. Anda dapat menonaktifkannya lewat tombol Edit.",
        },
        { status: 409 }
      );
    }

    const { data: deleted, error } = await supabase
      .from("service_catalog")
      .delete()
      .eq("id", id)
      .select("service_name")
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }

    const actorName = req.nextUrl.searchParams.get("actorName") || "Admin & Kasir";
    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "SERVICE_DELETED",
      summary: `Menghapus jasa "${deleted?.service_name ?? id}" dari katalog.`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus jasa" },
      { status: 500 }
    );
  }
}
