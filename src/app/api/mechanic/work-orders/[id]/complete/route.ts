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
    const targetStage = String(body.targetStage ?? "READY_FOR_PICKUP").toUpperCase();
    const mechanicName = String(body.mechanicName ?? "Mekanik Pit").trim();
    const mechanicNotes =
      body.mechanicNotes !== undefined ? String(body.mechanicNotes).trim() : undefined;
    const nextServiceKmTarget =
      body.nextServiceKmTarget !== undefined
        ? Number(body.nextServiceKmTarget) || null
        : undefined;

    const supabase = createServerSupabase();

    const { data: wo, error: woErr } = await supabase
      .from("work_orders")
      .select(
        `
        *,
        work_order_services(id, service_fee, is_completed),
        work_order_parts(id, quantity, unit_price, status, spare_parts(part_name))
      `
      )
      .eq("id", id)
      .maybeSingle();

    if (woErr || !wo) {
      return NextResponse.json({ error: "SPK tidak ditemukan." }, { status: 404 });
    }

    const parts = (wo.work_order_parts ?? []) as Array<{
      id: string;
      quantity: number;
      unit_price: number;
      status: string;
      spare_parts?: { part_name?: string } | Array<{ part_name?: string }>;
    }>;

    // Critical Acceptance Criteria #4: block completion if any part is REQUESTED or PENDING_APPROVAL
    const blockingParts = parts.filter((p) =>
      ["REQUESTED", "PENDING_APPROVAL", "APPROVED"].includes(p.status)
    );

    if (blockingParts.length > 0) {
      const partNames = blockingParts
        .map((p) => {
          const sp = Array.isArray(p.spare_parts) ? p.spare_parts[0] : p.spare_parts;
          return sp?.part_name || "Suku cadang";
        })
        .join(", ");

      return NextResponse.json(
        {
          error: `Tidak dapat menyelesaikan servis: masih ada suku cadang yang belum diserahterimakan dari gudang atau menunggu persetujuan (${partNames}).`,
        },
        { status: 409 }
      );
    }

    const services = (wo.work_order_services ?? []) as Array<{
      id: string;
      service_fee: number;
    }>;
    const servicesSum = services.reduce((sum, s) => sum + Number(s.service_fee), 0);
    const issuedPartsSum = parts
      .filter((p) => p.status === "ISSUED")
      .reduce((sum, p) => sum + Number(p.unit_price) * Number(p.quantity), 0);

    const baseServiceFee = Math.max(Number(wo.initial_estimate_idr || 0), servicesSum);
    const finalTotal = baseServiceFee + issuedPartsSum;

    const nextStatus = targetStage === "TESTING" ? "TESTING" : "READY_FOR_PICKUP";
    const nowIso = new Date().toISOString();

    const patch: Record<string, unknown> = {
      status: nextStatus,
      final_total_idr: finalTotal,
      updated_at: nowIso,
    };

    if (nextStatus === "READY_FOR_PICKUP") {
      patch.completed_at = nowIso;
    }
    if (mechanicNotes !== undefined) {
      patch.mechanic_notes = mechanicNotes;
    }
    if (nextServiceKmTarget !== undefined && nextServiceKmTarget !== null) {
      patch.next_service_km_target = nextServiceKmTarget;
    }

    const { data: updated, error: updErr } = await supabase
      .from("work_orders")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Mekanik Pit",
      actorName: mechanicName,
      actionType:
        nextStatus === "TESTING" ? "WORK_ORDER_TESTING" : "WORK_ORDER_READY",
      summary:
        nextStatus === "TESTING"
          ? `Menyelesaikan pengerjaan pit ${wo.spk_number}, masuk tahap Uji Jalan & Cuci.`
          : `Menyelesaikan seluruh SOP dan uji jalan ${wo.spk_number}. Motor siap diambil dan masuk antrean Kasir.`,
    });

    return NextResponse.json({ workOrder: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menyelesaikan pekerjaan" },
      { status: 500 }
    );
  }
}
