import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json().catch(() => ({}));
    const mechanicName = String(body.mechanicName ?? "Mekanik Pit").trim();

    const supabase = createServerSupabase();
    const { data: wo, error: findErr } = await supabase
      .from("work_orders")
      .select("id, spk_number, status, assigned_pit")
      .eq("id", id)
      .maybeSingle();

    if (findErr || !wo) {
      return NextResponse.json({ error: "SPK tidak ditemukan." }, { status: 404 });
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error } = await supabase
      .from("work_orders")
      .update({
        status: "IN_PROGRESS",
        started_at: nowIso,
        updated_at: nowIso,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Mekanik Pit",
      actorName: mechanicName,
      actionType: "WORK_ORDER_STARTED",
      summary: `Memulai pengerjaan ${wo.spk_number} di ${wo.assigned_pit}.`,
    });

    return NextResponse.json({ workOrder: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memulai pengerjaan SPK" },
      { status: 500 }
    );
  }
}
