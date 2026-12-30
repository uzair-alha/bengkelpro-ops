import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString, getJakartaDayStartIso } from "@/lib/types";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mechanicId = searchParams.get("mechanicId");

    if (!mechanicId) {
      return NextResponse.json(
        { error: "Parameter mechanicId diperlukan." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const today = getJakartaDateString();
    const todayStart = getJakartaDayStartIso(today);

    const [tasksRes, partsRes] = await Promise.all([
      supabase
        .from("work_orders")
        .select(
          `
          *,
          motorcycles(id, plate_number, brand, model_name, vehicle_type, production_year, engine_cc, current_odometer),
          customers(id, full_name, phone_number),
          service_packages(id, package_name, category, base_price, estimated_duration_minutes),
          physical_inspections(*),
          work_order_services(id, service_id, service_fee, is_completed, service_catalog(id, service_name, category, duration_minutes)),
          work_order_parts(id, spare_part_id, quantity, unit_price, status, worn_photo_url, reason_notes, approved_at, issued_at, created_at, spare_parts(id, sku, part_name, rack_location, current_stock, selling_price, unit, photo_url))
        `
        )
        .eq("mechanic_id", mechanicId)
        .or(`status.in.(QUEUED,IN_PROGRESS,TESTING,READY_FOR_PICKUP),completed_at.gte.${todayStart}`)
        .order("created_at", { ascending: true }),
      supabase
        .from("spare_parts")
        .select("*")
        .eq("is_active", true)
        .order("part_name", { ascending: true }),
    ]);

    if (tasksRes.error) {
      return NextResponse.json({ error: tasksRes.error.message }, { status: 500 });
    }

    const tasks = (tasksRes.data ?? []).map((task) => ({
      ...task,
      work_order_services: [...(task.work_order_services ?? [])].sort((a, b) =>
        String(a.id).localeCompare(String(b.id))
      ),
      work_order_parts: [...(task.work_order_parts ?? [])].sort(
        (a, b) =>
          new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime() ||
          String(a.id).localeCompare(String(b.id))
      ),
    }));
    const priorityOrder: Record<string, number> = {
      IN_PROGRESS: 0,
      TESTING: 1,
      QUEUED: 2,
      READY_FOR_PICKUP: 3,
      COMPLETED: 4,
      CANCELLED: 5,
    };

    tasks.sort(
      (a, b) =>
        (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9) ||
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    return NextResponse.json({
      serverToday: today,
      tasks,
      spareParts: partsRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat daftar kerja pit mekanik" },
      { status: 500 }
    );
  }
}
