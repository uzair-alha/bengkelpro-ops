import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString, getJakartaDayStartIso } from "@/lib/types";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const today = getJakartaDateString();
    const todayStart = getJakartaDayStartIso(today);

    const [
      woRes,
      bookingsRes,
      mechanicsRes,
      packagesRes,
      catalogRes,
      motosRes,
      inspectionsRes,
    ] = await Promise.all([
      supabase
        .from("work_orders")
        .select(
          `
          *,
          motorcycles(id, plate_number, brand, model_name, vehicle_type, current_odometer, production_year, engine_cc),
          customers(id, full_name, phone_number),
          mechanic:users!work_orders_mechanic_id_fkey(id, full_name, assigned_pit),
          service_packages(id, package_name, base_price, estimated_duration_minutes),
          physical_inspections(*),
          work_order_services(id, service_id, service_fee, is_completed, service_catalog(service_name)),
          work_order_parts(id, quantity, unit_price, status, spare_parts(part_name, sku))
        `
        )
        .or(`status.in.(QUEUED,IN_PROGRESS,TESTING,READY_FOR_PICKUP),created_at.gte.${todayStart}`)
        .order("created_at", { ascending: false }),
      supabase
        .from("bookings")
        .select(
          `
          *,
          customers(id, full_name, phone_number),
          motorcycles(id, plate_number, brand, model_name, vehicle_type, current_odometer, production_year, engine_cc),
          service_packages(id, package_name, base_price, estimated_duration_minutes)
        `
        )
        .in("status", ["BOOKED", "AWAITING_CONFIRMATION", "CONFIRMED", "NO_SHOW", "CANCELLED"])
        .order("scheduled_date", { ascending: true }),
      supabase
        .from("users")
        .select("id, full_name, assigned_pit, phone_number, is_active")
        .eq("role", "MECHANIC")
        .eq("is_active", true)
        .order("assigned_pit", { ascending: true }),
      supabase
        .from("service_packages")
        .select("*")
        .eq("is_active", true)
        .order("base_price", { ascending: true }),
      supabase
        .from("service_catalog")
        .select("*")
        .eq("is_active", true)
        .order("service_fee", { ascending: true }),
      supabase
        .from("motorcycles")
        .select(
          "id, customer_id, plate_number, brand, model_name, vehicle_type, current_odometer, production_year, engine_cc, customers(id, full_name, phone_number)"
        )
        .order("plate_number", { ascending: true }),
      supabase
        .from("physical_inspections")
        .select(
          "*, motorcycles(id, plate_number, brand, model_name, customers(full_name)), advisor:users!physical_inspections_advisor_id_fkey(full_name)"
        )
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    if (woRes.error) {
      return NextResponse.json({ error: woRes.error.message }, { status: 500 });
    }

    const workOrders = woRes.data ?? [];
    const mechanics = (mechanicsRes.data ?? []).map((m) => {
      const activeCount = workOrders.filter(
        (wo) =>
          wo.mechanic_id === m.id &&
          ["QUEUED", "IN_PROGRESS", "TESTING"].includes(wo.status)
      ).length;
      const inProgressOrder = workOrders.find(
        (wo) => wo.mechanic_id === m.id && wo.status === "IN_PROGRESS"
      );
      return {
        ...m,
        activeCount,
        currentPlate: inProgressOrder?.motorcycles?.plate_number ?? null,
      };
    });

    const pkgNameMap = new Map<string, string>();
    for (const p of packagesRes.data ?? []) {
      pkgNameMap.set(String(p.id), p.package_name);
    }

    const rawBookings = bookingsRes.data ?? [];
    const noShowCountByMoto = new Map<string, number>();
    for (const bk of rawBookings) {
      if (bk.status === "NO_SHOW" && bk.motorcycle_id) {
        const key = String(bk.motorcycle_id);
        noShowCountByMoto.set(key, (noShowCountByMoto.get(key) ?? 0) + 1);
      }
    }

    const statusOrder: Record<string, number> = {
      AWAITING_CONFIRMATION: 0,
      BOOKED: 1,
      CONFIRMED: 2,
      NO_SHOW: 3,
      CANCELLED: 4,
    };

    const bookings = rawBookings
      .map((bk) => {
        const rawIds = Array.isArray(bk.selected_package_ids) ? bk.selected_package_ids : [];
        const selectedPackageNames = rawIds
          .map((id: unknown) => pkgNameMap.get(String(id)))
          .filter((n: string | undefined): n is string => Boolean(n));
        if (selectedPackageNames.length === 0 && bk.service_packages?.package_name) {
          selectedPackageNames.push(bk.service_packages.package_name);
        }
        return {
          ...bk,
          selected_package_names: selectedPackageNames,
          no_show_count: bk.motorcycle_id
            ? noShowCountByMoto.get(String(bk.motorcycle_id)) ?? 0
            : 0,
        };
      })
      .sort((a, b) => {
        const sa = statusOrder[a.status] ?? 9;
        const sb = statusOrder[b.status] ?? 9;
        if (sa !== sb) return sa - sb;
        return String(a.scheduled_date).localeCompare(String(b.scheduled_date));
      });

    return NextResponse.json({
      serverToday: today,
      workOrders,
      bookings,
      mechanics,
      packages: packagesRes.data ?? [],
      serviceCatalog: catalogRes.data ?? [],
      motorcycles: motosRes.data ?? [],
      inspections: inspectionsRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat antrean Service Advisor" },
      { status: 500 }
    );
  }
}
