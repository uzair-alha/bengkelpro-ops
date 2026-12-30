import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString, getJakartaDayStartIso } from "@/lib/types";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const today = getJakartaDateString();
    const todayStart = getJakartaDayStartIso(today);

    const [readyRes, paidRes] = await Promise.all([
      supabase
        .from("work_orders")
        .select(
          `
          *,
          motorcycles(id, plate_number, brand, model_name, vehicle_type, current_odometer),
          customers(id, full_name, phone_number),
          mechanic:users!work_orders_mechanic_id_fkey(id, full_name, assigned_pit),
          service_packages(id, package_name, base_price),
          work_order_services(id, service_fee, is_completed, service_catalog(service_name)),
          work_order_parts(id, quantity, unit_price, status, spare_parts(sku, part_name, unit))
        `
        )
        .eq("status", "READY_FOR_PICKUP")
        .order("completed_at", { ascending: true }),
      supabase
        .from("invoices")
        .select(
          `
          *,
          cashier:users!invoices_cashier_id_fkey(full_name),
          work_orders(
            id, spk_number, assigned_pit, mechanic_notes, next_service_km_target,
            motorcycles(plate_number, brand, model_name, current_odometer),
            customers(full_name, phone_number),
            mechanic:users!work_orders_mechanic_id_fkey(full_name),
            service_packages(package_name),
            work_order_services(service_fee, service_catalog(service_name)),
            work_order_parts(quantity, unit_price, status, spare_parts(part_name, sku, unit))
          )
        `
        )
        .gte("paid_at", todayStart)
        .order("paid_at", { ascending: false }),
    ]);

    if (readyRes.error) {
      return NextResponse.json({ error: readyRes.error.message }, { status: 500 });
    }

    const readyOrders = (readyRes.data ?? []).map((wo) => {
      const services = (wo.work_order_services ?? []) as Array<{ service_fee: number }>;
      const parts = (wo.work_order_parts ?? []) as Array<{
        quantity: number;
        unit_price: number;
        status: string;
      }>;
      const issuedParts = parts.filter((p) => p.status === "ISSUED");
      const subtotalServices =
        wo.service_packages?.base_price ??
        (services.reduce((a, b) => a + Number(b.service_fee), 0) ||
          Number(wo.initial_estimate_idr || 0));
      const subtotalParts = issuedParts.reduce(
        (acc, p) => acc + Number(p.unit_price) * Number(p.quantity),
        0
      );
      return {
        ...wo,
        computedSubtotalServices: subtotalServices,
        computedSubtotalParts: subtotalParts,
        computedGrandTotal: subtotalServices + subtotalParts,
      };
    });

    return NextResponse.json({
      serverToday: today,
      readyOrders,
      paidToday: paidRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat daftar kasir" },
      { status: 500 }
    );
  }
}
