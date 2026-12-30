import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString } from "@/lib/types";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const today = getJakartaDateString();

    // Build last 7 dates in Asia/Jakarta (oldest -> today)
    const days: string[] = [];
    const baseMs = new Date(`${today}T12:00:00+07:00`).getTime();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(baseMs - i * 86400000);
      days.push(getJakartaDateString(d));
    }
    const startIso = `${days[0]}T00:00:00+07:00`;

    const [
      invoicesRes,
      activeWoRes,
      servicesRes,
      packagesRes,
      partsRes,
      staffRes,
      customersRes,
      logsRes,
    ] = await Promise.all([
      supabase
        .from("invoices")
        .select(
          `
          *,
          work_orders(
            id, spk_number, assigned_pit, mechanic_id, package_id, status,
            motorcycles(plate_number, brand, model_name, vehicle_type),
            service_packages(package_name, category),
            mechanic:users!work_orders_mechanic_id_fkey(id, full_name, assigned_pit)
          )
        `
        )
        .gte("paid_at", startIso)
        .order("paid_at", { ascending: false }),
      supabase
        .from("work_orders")
        .select(
          "id, spk_number, status, assigned_pit, mechanic_id, initial_estimate_idr, final_total_idr, created_at"
        )
        .in("status", ["QUEUED", "IN_PROGRESS", "TESTING", "READY_FOR_PICKUP"]),
      supabase.from("service_catalog").select("*").order("category", { ascending: true }),
      supabase.from("service_packages").select("*").order("base_price", { ascending: true }),
      supabase.from("spare_parts").select("*").order("part_name", { ascending: true }),
      supabase
        .from("users")
        .select("id, email, full_name, phone_number, role, assigned_pit, staff_pin, is_active, created_at")
        .order("role", { ascending: true }),
      supabase
        .from("customers")
        .select(
          "id, full_name, phone_number, email, created_at, motorcycles(id, plate_number, brand, model_name, vehicle_type, current_odometer)"
        )
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("activity_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    if (invoicesRes.error) {
      return NextResponse.json({ error: invoicesRes.error.message }, { status: 500 });
    }

    const invoices = invoicesRes.data ?? [];
    const activeOrders = activeWoRes.data ?? [];
    const staffList = staffRes.data ?? [];
    const partsList = partsRes.data ?? [];

    // Today's KPIs
    const todayInvoices = invoices.filter(
      (inv) => getJakartaDateString(new Date(inv.paid_at)) === today
    );
    const todayRevenue = todayInvoices.reduce((s, inv) => s + Number(inv.grand_total), 0);
    const readyCount = activeOrders.filter((w) => w.status === "READY_FOR_PICKUP").length;
    const inPitCount = activeOrders.filter((w) =>
      ["IN_PROGRESS", "TESTING"].includes(w.status)
    ).length;
    const totalMechanics = Math.max(
      1,
      staffList.filter((u) => u.role === "MECHANIC" && u.is_active).length
    );
    const pitUtilizationPct = Math.min(
      100,
      Math.round((inPitCount / totalMechanics) * 100)
    );

    // 7-day daily series
    const dayLabelsShort = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
    });

    const dailySeries = days.map((dateStr) => {
      const dayInvs = invoices.filter(
        (inv) => getJakartaDateString(new Date(inv.paid_at)) === dateStr
      );
      const revenueServices = dayInvs.reduce(
        (s, inv) => s + Number(inv.subtotal_services),
        0
      );
      const revenueParts = dayInvs.reduce((s, inv) => s + Number(inv.subtotal_parts), 0);
      const totalRevenue = dayInvs.reduce((s, inv) => s + Number(inv.grand_total), 0);
      const dObj = new Date(`${dateStr}T12:00:00+07:00`);
      return {
        date: dateStr,
        label: dayLabelsShort.format(dObj),
        units: dayInvs.length,
        revenueServices,
        revenueParts,
        totalRevenue,
      };
    });

    // Category composition (7-day)
    const categoryCounts: Record<string, { count: number; revenue: number }> = {};
    const vehicleCounts: Record<string, number> = { Matic: 0, Bebek: 0, Sport: 0 };
    const mechanicStatsMap: Record<
      string,
      {
        id: string;
        fullName: string;
        pit: string;
        units: number;
        serviceRevenue: number;
        commissionIdr: number;
      }
    > = {};

    for (const m of staffList.filter((u) => u.role === "MECHANIC" && u.is_active)) {
      mechanicStatsMap[m.id] = {
        id: m.id,
        fullName: m.full_name,
        pit: m.assigned_pit || "Pit",
        units: 0,
        serviceRevenue: 0,
        commissionIdr: 0,
      };
    }

    let total7DayServices = 0;
    let total7DayParts = 0;
    let total7DayGrand = 0;

    for (const inv of invoices) {
      const srv = Number(inv.subtotal_services);
      const prt = Number(inv.subtotal_parts);
      const grd = Number(inv.grand_total);
      total7DayServices += srv;
      total7DayParts += prt;
      total7DayGrand += grd;

      const wo = Array.isArray(inv.work_orders) ? inv.work_orders[0] : inv.work_orders;
      const pkg = wo
        ? Array.isArray(wo.service_packages)
          ? wo.service_packages[0]
          : wo.service_packages
        : null;
      const cat = pkg?.category || "Servis Berkala";
      if (!categoryCounts[cat]) categoryCounts[cat] = { count: 0, revenue: 0 };
      categoryCounts[cat].count += 1;
      categoryCounts[cat].revenue += grd;

      const moto = wo
        ? Array.isArray(wo.motorcycles)
          ? wo.motorcycles[0]
          : wo.motorcycles
        : null;
      const rawVt = String(moto?.vehicle_type || "Matic").trim().toUpperCase();
      const vt =
        rawVt === "BEBEK" ? "Bebek" : rawVt === "SPORT" ? "Sport" : "Matic";
      vehicleCounts[vt] = (vehicleCounts[vt] || 0) + 1;

      if (wo?.mechanic_id && mechanicStatsMap[wo.mechanic_id]) {
        mechanicStatsMap[wo.mechanic_id].units += 1;
        mechanicStatsMap[wo.mechanic_id].serviceRevenue += srv;
        // 20% mechanic commission on service fee
        mechanicStatsMap[wo.mechanic_id].commissionIdr += Math.round(srv * 0.2);
      }
    }

    const totalVehicles = Object.values(vehicleCounts).reduce((a, b) => a + b, 0) || 1;
    const vehicleDistribution = Object.entries(vehicleCounts).map(([type, count]) => ({
      type,
      count,
      percentage: Math.round((count / totalVehicles) * 100),
    }));

    const categoryBreakdown = Object.entries(categoryCounts)
      .map(([category, val]) => ({
        category,
        count: val.count,
        revenue: val.revenue,
      }))
      .sort((a, b) => b.count - a.count);

    const mechanicPerformance = Object.values(mechanicStatsMap).sort(
      (a, b) => b.units - a.units
    );

    const lowStockCount = partsList.filter(
      (p) => p.is_active && Number(p.current_stock) <= Number(p.minimum_stock)
    ).length;

    return NextResponse.json({
      serverToday: today,
      kpis: {
        todayRevenue,
        todayCompletedUnits: todayInvoices.length,
        activeInPit: inPitCount,
        readyForCashier: readyCount,
        queuedCount: activeOrders.filter((w) => w.status === "QUEUED").length,
        pitUtilizationPct,
        lowStockCount,
        total7DayRevenue: total7DayGrand,
        total7DayUnits: invoices.length,
      },
      analytics7Days: {
        dailySeries,
        categoryBreakdown,
        vehicleDistribution,
        revenueSplit: {
          services: total7DayServices,
          parts: total7DayParts,
          servicesPct:
            total7DayServices + total7DayParts > 0
              ? Math.round(
                  (total7DayServices / (total7DayServices + total7DayParts)) * 100
                )
              : 50,
          partsPct:
            total7DayServices + total7DayParts > 0
              ? Math.round(
                  (total7DayParts / (total7DayServices + total7DayParts)) * 100
                )
              : 50,
        },
        mechanicPerformance,
      },
      masterData: {
        services: servicesRes.data ?? [],
        packages: packagesRes.data ?? [],
        parts: partsList,
        staff: staffList,
        customers: customersRes.data ?? [],
      },
      activityLogs: logsRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat dashboard admin" },
      { status: 500 }
    );
  }
}
