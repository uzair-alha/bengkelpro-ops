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
    const mechanicId = String(body.mechanicId ?? "").trim();
    const advisorName = String(body.advisorName ?? "Service Advisor").trim();

    if (!mechanicId) {
      return NextResponse.json(
        { error: "Pilih pit mekanik tujuan terlebih dahulu." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const [woRes, mechRes] = await Promise.all([
      supabase
        .from("work_orders")
        .select("id, spk_number, status")
        .eq("id", id)
        .maybeSingle(),
      supabase
        .from("users")
        .select("id, full_name, assigned_pit")
        .eq("id", mechanicId)
        .maybeSingle(),
    ]);

    if (!woRes.data || !mechRes.data) {
      return NextResponse.json(
        { error: "SPK atau mekanik tujuan tidak ditemukan." },
        { status: 404 }
      );
    }

    if (["COMPLETED", "CANCELLED"].includes(woRes.data.status)) {
      return NextResponse.json(
        { error: "SPK yang sudah selesai tidak dapat dipindahkan pit." },
        { status: 409 }
      );
    }

    const assignedPit = mechRes.data.assigned_pit || "Pit 1";

    const { data: updated, error } = await supabase
      .from("work_orders")
      .update({
        mechanic_id: mechRes.data.id,
        assigned_pit: assignedPit,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Service Advisor",
      actorName: advisorName,
      actionType: "SPK_REASSIGNED",
      summary: `Mengalihkan ${woRes.data.spk_number} ke ${assignedPit} (${mechRes.data.full_name}).`,
    });

    return NextResponse.json({ workOrder: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal mengalihkan penugasan pit" },
      { status: 500 }
    );
  }
}
