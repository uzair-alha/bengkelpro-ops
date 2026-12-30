import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const workOrderServiceId = String(body.workOrderServiceId ?? "").trim();
    const isCompleted = Boolean(body.isCompleted);
    const mechanicNotes =
      body.mechanicNotes !== undefined ? String(body.mechanicNotes) : undefined;
    const nextServiceKmTarget =
      body.nextServiceKmTarget !== undefined
        ? Number(body.nextServiceKmTarget) || null
        : undefined;

    const supabase = createServerSupabase();

    if (workOrderServiceId) {
      const { error: srvErr } = await supabase
        .from("work_order_services")
        .update({ is_completed: isCompleted })
        .eq("id", workOrderServiceId)
        .eq("work_order_id", id);

      if (srvErr) {
        return NextResponse.json({ error: srvErr.message }, { status: 500 });
      }
    }

    if (mechanicNotes !== undefined || nextServiceKmTarget !== undefined) {
      const patch: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };
      if (mechanicNotes !== undefined) patch.mechanic_notes = mechanicNotes;
      if (nextServiceKmTarget !== undefined)
        patch.next_service_km_target = nextServiceKmTarget;

      await supabase.from("work_orders").update(patch).eq("id", id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui checklist SOP" },
      { status: 500 }
    );
  }
}
