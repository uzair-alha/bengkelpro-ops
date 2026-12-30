import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";
import { resolveSopServiceIdsForPackages } from "@/lib/service-sop";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const motorcycleId = String(body.motorcycleId ?? "").trim();
    const advisorId = String(body.advisorId ?? "").trim();
    const advisorName = String(body.advisorName ?? "Service Advisor").trim();
    const mechanicId = String(body.mechanicId ?? "").trim();
    const packageId = body.packageId ? String(body.packageId).trim() : null;
    const inspectionId = body.inspectionId ? String(body.inspectionId).trim() : null;
    const bookingId = body.bookingId ? String(body.bookingId).trim() : null;
    const complaintNotes = String(body.complaintNotes ?? "").trim() || null;
    const selectedServiceIds: string[] = Array.isArray(body.serviceIds)
      ? body.serviceIds.map(String)
      : [];

    if (!motorcycleId || !advisorId || !mechanicId) {
      return NextResponse.json(
        { error: "Kendaraan, Service Advisor, dan Pit Mekanik wajib dipilih." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const [motoRes, mechRes, allPkgsRes, catalogRes, bookingRes] = await Promise.all([
      supabase
        .from("motorcycles")
        .select("id, customer_id, plate_number, brand, model_name, current_odometer")
        .eq("id", motorcycleId)
        .maybeSingle(),
      supabase
        .from("users")
        .select("id, full_name, assigned_pit")
        .eq("id", mechanicId)
        .maybeSingle(),
      supabase.from("service_packages").select("id, package_name, category, base_price"),
      supabase.from("service_catalog").select("*").eq("is_active", true),
      bookingId
        ? supabase
            .from("bookings")
            .select("id, service_package_id, selected_package_ids, estimated_total_idr")
            .eq("id", bookingId)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    if (!motoRes.data || !mechRes.data) {
      return NextResponse.json(
        { error: "Kendaraan atau mekanik pit tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: spkNumData, error: rpcErr } = await supabase.rpc("next_spk_number");
    const spkNumber =
      !rpcErr && spkNumData
        ? String(spkNumData)
        : `SPK-2026-${Math.floor(1000 + Math.random() * 8999)}`;

    const allPackages = allPkgsRes.data ?? [];
    const catalogItems = catalogRes.data ?? [];
    const bookingPkgIds = Array.isArray(bookingRes.data?.selected_package_ids)
      ? bookingRes.data.selected_package_ids.map(String)
      : [];
    const effectivePkgIds =
      bookingPkgIds.length > 0
        ? bookingPkgIds
        : packageId
          ? [packageId]
          : bookingRes.data?.service_package_id
            ? [String(bookingRes.data.service_package_id)]
            : [];

    const resolvedServiceIds =
      selectedServiceIds.length > 0
        ? selectedServiceIds
        : resolveSopServiceIdsForPackages(effectivePkgIds, allPackages, catalogItems);

    const chosenCatalog = catalogItems.filter((c) => resolvedServiceIds.includes(c.id));

    const servicesTotal = chosenCatalog.reduce((acc, s) => acc + Number(s.service_fee), 0);
    const matchedPkg = packageId ? allPackages.find((p) => p.id === packageId) : null;
    const bookingEstimate = Number(bookingRes.data?.estimated_total_idr ?? 0);
    const initialEstimate =
      bookingEstimate > 0
        ? bookingEstimate
        : matchedPkg
          ? Number(matchedPkg.base_price)
          : servicesTotal || 85000;

    const assignedPit = mechRes.data.assigned_pit || "Pit 1";

    const { data: workOrder, error: woErr } = await supabase
      .from("work_orders")
      .insert({
        spk_number: spkNumber,
        motorcycle_id: motoRes.data.id,
        customer_id: motoRes.data.customer_id,
        advisor_id: advisorId,
        mechanic_id: mechRes.data.id,
        package_id: packageId,
        inspection_id: inspectionId,
        assigned_pit: assignedPit,
        status: "QUEUED",
        complaint_notes: complaintNotes,
        initial_estimate_idr: initialEstimate,
        final_total_idr: initialEstimate,
        next_service_km_target: motoRes.data.current_odometer + 2500,
      })
      .select("*")
      .single();

    if (woErr || !workOrder) {
      return NextResponse.json(
        { error: woErr?.message || "Gagal menerbitkan SPK" },
        { status: 500 }
      );
    }

    // Insert SOP checklist items into work_order_services
    if (chosenCatalog.length > 0) {
      // Scale fees slightly or use catalog fees directly; if package selected, distribute/keep catalog fee
      const rows = chosenCatalog.map((item) => ({
        work_order_id: workOrder.id,
        service_id: item.id,
        service_fee: item.service_fee,
        is_completed: false,
      }));
      await supabase.from("work_order_services").insert(rows);
    }

    if (bookingId) {
      await supabase
        .from("bookings")
        .update({ status: "ARRIVED" })
        .eq("id", bookingId);
    }

    await logActivity({
      actorRole: "Service Advisor",
      actorName: advisorName,
      actionType: "SPK_ISSUED",
      summary: `Menerbitkan ${spkNumber} untuk ${motoRes.data.brand} ${motoRes.data.model_name} (${motoRes.data.plate_number}) ke ${assignedPit} (${mechRes.data.full_name}).`,
    });

    return NextResponse.json({ workOrder, spkNumber }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menerbitkan SPK baru" },
      { status: 500 }
    );
  }
}
