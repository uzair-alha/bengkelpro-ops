import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString, getJakartaDayStartIso } from "@/lib/types";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const today = getJakartaDateString();
    const todayStart = getJakartaDayStartIso(today);

    const [queueRes, pendingRes, issuedRes, lowStockRes] = await Promise.all([
      supabase
        .from("work_order_parts")
        .select(
          `
          *,
          spare_parts(id, sku, part_name, category, rack_location, current_stock, minimum_stock, unit, selling_price, photo_url),
          requester:users!work_order_parts_requested_by_fkey(id, full_name, assigned_pit),
          work_orders(id, spk_number, assigned_pit, status, motorcycles(plate_number, brand, model_name), customers(full_name))
        `
        )
        .eq("status", "REQUESTED")
        .order("approved_at", { ascending: true }),
      supabase
        .from("work_order_parts")
        .select(
          `
          *,
          spare_parts(id, sku, part_name, rack_location, current_stock, unit),
          requester:users!work_order_parts_requested_by_fkey(id, full_name, assigned_pit),
          work_orders(id, spk_number, assigned_pit, motorcycles(plate_number, brand, model_name), customers(full_name))
        `
        )
        .eq("status", "PENDING_APPROVAL")
        .order("created_at", { ascending: false }),
      supabase
        .from("work_order_parts")
        .select(
          `
          *,
          spare_parts(id, sku, part_name, rack_location, unit),
          requester:users!work_order_parts_requested_by_fkey(id, full_name, assigned_pit),
          work_orders(id, spk_number, assigned_pit, motorcycles(plate_number, brand, model_name))
        `
        )
        .eq("status", "ISSUED")
        .gte("issued_at", todayStart)
        .order("issued_at", { ascending: false }),
      supabase
        .from("spare_parts")
        .select("*")
        .eq("is_active", true)
        .order("current_stock", { ascending: true }),
    ]);

    if (queueRes.error) {
      return NextResponse.json({ error: queueRes.error.message }, { status: 500 });
    }

    const allParts = lowStockRes.data ?? [];
    const criticalParts = allParts.filter(
      (p) => Number(p.current_stock) <= Number(p.minimum_stock)
    );

    return NextResponse.json({
      serverToday: today,
      requestedQueue: queueRes.data ?? [],
      pendingApprovalQueue: pendingRes.data ?? [],
      issuedToday: issuedRes.data ?? [],
      criticalPartsCount: criticalParts.length,
      criticalParts,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat antrean gudang" },
      { status: 500 }
    );
  }
}
