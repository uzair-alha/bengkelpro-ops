import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString, normalizePlate } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const motorcycleIdParam = searchParams.get("motorcycleId");
    const plateParam = searchParams.get("plate");

    if (!motorcycleIdParam && !plateParam) {
      return NextResponse.json(
        { error: "Parameter motorcycleId atau plate diperlukan." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    let motoQuery = supabase
      .from("motorcycles")
      .select(
        "id, customer_id, plate_number, brand, model_name, vehicle_type, production_year, engine_cc, current_odometer, customers(id, full_name, phone_number, email)"
      );

    if (motorcycleIdParam) {
      motoQuery = motoQuery.eq("id", motorcycleIdParam);
    } else if (plateParam) {
      motoQuery = motoQuery.eq("plate_number", normalizePlate(plateParam));
    }

    const { data: motorcycle, error: motoErr } = await motoQuery.maybeSingle();

    if (motoErr || !motorcycle) {
      return NextResponse.json(
        { error: "Data kendaraan tidak ditemukan." },
        { status: 404 }
      );
    }

    // Fetch all work orders for this motorcycle
    const { data: workOrders, error: woErr } = await supabase
      .from("work_orders")
      .select(
        `
        *,
        service_packages(id, package_name, category, base_price, estimated_duration_minutes),
        mechanic:users!work_orders_mechanic_id_fkey(id, full_name, assigned_pit, phone_number),
        advisor:users!work_orders_advisor_id_fkey(id, full_name, phone_number),
        physical_inspections(*),
        work_order_services(id, service_id, service_fee, is_completed, service_catalog(id, service_name, category)),
        work_order_parts(id, spare_part_id, quantity, unit_price, status, worn_photo_url, reason_notes, approved_at, issued_at, created_at, spare_parts(id, sku, part_name, category, unit, photo_url)),
        invoices(id, invoice_number, subtotal_services, subtotal_parts, discount_amount, grand_total, payment_method, paid_at)
      `
      )
      .eq("motorcycle_id", motorcycle.id)
      .order("created_at", { ascending: false });

    if (woErr) {
      return NextResponse.json({ error: woErr.message }, { status: 500 });
    }

    const allOrders = workOrders ?? [];
    const activeWorkOrder =
      allOrders.find((wo) =>
        ["QUEUED", "IN_PROGRESS", "TESTING", "READY_FOR_PICKUP"].includes(wo.status)
      ) ?? null;

    const historyWorkOrders = allOrders.filter(
      (wo) => wo.status === "COMPLETED" || wo.status === "CANCELLED"
    );

    const [{ data: bookings }, { data: allPackages }] = await Promise.all([
      supabase
        .from("bookings")
        .select("*, service_packages(id, package_name, base_price, estimated_duration_minutes)")
        .eq("motorcycle_id", motorcycle.id)
        .order("scheduled_date", { ascending: false })
        .limit(8),
      supabase.from("service_packages").select("id, package_name"),
    ]);

    const pkgNameMap = new Map<string, string>();
    for (const p of allPackages ?? []) {
      pkgNameMap.set(String(p.id), p.package_name);
    }

    const enrichedBookings = (bookings ?? []).map((b) => {
      const rawIds = Array.isArray(b.selected_package_ids) ? b.selected_package_ids : [];
      const names = rawIds
        .map((id: unknown) => pkgNameMap.get(String(id)))
        .filter((n: string | undefined): n is string => Boolean(n));
      if (names.length === 0 && b.service_packages?.package_name) {
        names.push(b.service_packages.package_name);
      }
      return {
        ...b,
        selected_package_names: names,
      };
    });

    // Compute recommended next service target
    const latestCompleted = historyWorkOrders.find((h) => h.status === "COMPLETED");
    const recommendedNextKm =
      activeWorkOrder?.next_service_km_target ||
      latestCompleted?.next_service_km_target ||
      motorcycle.current_odometer + 2500;

    const cust = Array.isArray(motorcycle.customers)
      ? motorcycle.customers[0]
      : motorcycle.customers;

    return NextResponse.json({
      serverToday: getJakartaDateString(),
      customer: cust,
      motorcycle: {
        id: motorcycle.id,
        plate_number: motorcycle.plate_number,
        brand: motorcycle.brand,
        model_name: motorcycle.model_name,
        vehicle_type: motorcycle.vehicle_type,
        production_year: motorcycle.production_year,
        engine_cc: motorcycle.engine_cc,
        current_odometer: motorcycle.current_odometer,
      },
      activeWorkOrder,
      historyWorkOrders,
      bookings: enrichedBookings,
      recommendation: {
        nextServiceKm: recommendedNextKm,
        kmRemaining: Math.max(0, recommendedNextKm - motorcycle.current_odometer),
        intervalNote: "Rekomendasi servis berkala setiap 2.500 km atau 60 hari pemakaian.",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data portal pelanggan" },
      { status: 500 }
    );
  }
}
