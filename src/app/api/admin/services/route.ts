import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";

export async function GET() {
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from("service_catalog")
    .select("*")
    .order("category", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ services: data ?? [] });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const serviceName = String(body.service_name ?? "").trim();
    const category = String(body.category ?? "Servis Berkala").trim();
    const serviceFee = Math.max(0, Number(body.service_fee) || 0);
    const durationMinutes = Math.max(5, Number(body.duration_minutes) || 20);
    const description = String(body.description ?? "").trim() || null;
    const actorName = String(body.actorName ?? "Admin & Kasir").trim();

    if (!serviceName || serviceFee <= 0) {
      return NextResponse.json(
        { error: "Nama jasa dan tarif jasa wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const { data, error } = await supabase
      .from("service_catalog")
      .insert({
        service_name: serviceName,
        category,
        service_fee: serviceFee,
        duration_minutes: durationMinutes,
        description,
        is_active: true,
      })
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "SERVICE_CREATED",
      summary: `Menambahkan jasa baru "${serviceName}" (${category}) dengan tarif Rp ${serviceFee.toLocaleString("id-ID")}.`,
    });

    return NextResponse.json({ service: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menambahkan jasa" },
      { status: 500 }
    );
  }
}
