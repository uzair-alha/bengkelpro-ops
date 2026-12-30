import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";
import { InspectionCondition } from "@/lib/types";

const VALID_CONDITIONS: InspectionCondition[] = [
  "GOOD",
  "ATTENTION_NEEDED",
  "CRITICAL_DAMAGE",
];

function sanitizeCondition(val: unknown): InspectionCondition {
  const s = String(val ?? "GOOD").toUpperCase() as InspectionCondition;
  return VALID_CONDITIONS.includes(s) ? s : "GOOD";
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const motorcycleId = String(body.motorcycleId ?? "").trim();
    const advisorId = String(body.advisorId ?? "").trim();
    const advisorName = String(body.advisorName ?? "Service Advisor").trim();
    const odometerIn = Math.max(0, Number(body.odometerIn) || 0);
    const fuelLevel = String(body.fuelLevel ?? "50%").trim();

    if (!motorcycleId || !advisorId) {
      return NextResponse.json(
        { error: "Pilih kendaraan dan pastikan sesi Service Advisor aktif." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: moto } = await supabase
      .from("motorcycles")
      .select("id, plate_number, brand, model_name")
      .eq("id", motorcycleId)
      .maybeSingle();

    if (!moto) {
      return NextResponse.json(
        { error: "Data kendaraan tidak ditemukan." },
        { status: 404 }
      );
    }

    const { data: inspection, error } = await supabase
      .from("physical_inspections")
      .insert({
        motorcycle_id: motorcycleId,
        advisor_id: advisorId,
        odometer_in: odometerIn,
        fuel_level: fuelLevel,
        tire_wheel: sanitizeCondition(body.tire_wheel),
        brakes: sanitizeCondition(body.brakes),
        electrical_battery: sanitizeCondition(body.electrical_battery),
        lighting: sanitizeCondition(body.lighting),
        engine_oil: sanitizeCondition(body.engine_oil),
        transmission_oil: sanitizeCondition(body.transmission_oil),
        air_filter: sanitizeCondition(body.air_filter),
        cvt_chain: sanitizeCondition(body.cvt_chain),
        suspension: sanitizeCondition(body.suspension),
        body_scratches_notes: String(body.bodyScratchesNotes ?? "").trim() || null,
        inspection_notes: String(body.inspectionNotes ?? "").trim() || null,
      })
      .select("*")
      .single();

    if (error || !inspection) {
      return NextResponse.json(
        { error: error?.message || "Gagal menyimpan hasil inspeksi 9 titik" },
        { status: 500 }
      );
    }

    if (odometerIn > 0) {
      await supabase
        .from("motorcycles")
        .update({
          current_odometer: odometerIn,
          updated_at: new Date().toISOString(),
        })
        .eq("id", motorcycleId);
    }

    await logActivity({
      actorRole: "Service Advisor",
      actorName: advisorName,
      actionType: "INSPECTION_RECORDED",
      summary: `Menyelesaikan inspeksi fisik 9 titik untuk ${moto.brand} ${moto.model_name} (${moto.plate_number}) pada odometer ${odometerIn.toLocaleString("id-ID")} km.`,
    });

    return NextResponse.json({ inspection }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses inspeksi fisik" },
      { status: 500 }
    );
  }
}
