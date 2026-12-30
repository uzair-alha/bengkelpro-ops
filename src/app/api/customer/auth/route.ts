import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { normalizePlate } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const plateNumber = normalizePlate(String(body.plateNumber ?? ""));
    const accessPin = String(body.accessPin ?? "").trim();

    if (!plateNumber || !accessPin) {
      return NextResponse.json(
        { error: "Masukkan nomor polisi dan PIN 4 digit kendaraan Anda." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const { data: moto, error } = await supabase
      .from("motorcycles")
      .select(
        "id, customer_id, plate_number, brand, model_name, access_pin, customers(id, full_name, phone_number)"
      )
      .eq("plate_number", plateNumber)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!moto || moto.access_pin !== accessPin) {
      return NextResponse.json(
        { error: "Nomor polisi atau PIN tidak cocok. Periksa kembali tiket registrasi Anda." },
        { status: 401 }
      );
    }

    const cust = Array.isArray(moto.customers) ? moto.customers[0] : moto.customers;

    return NextResponse.json({
      session: {
        customerId: moto.customer_id,
        customerName: cust?.full_name ?? "Pelanggan",
        phoneNumber: cust?.phone_number ?? "",
        motorcycleId: moto.id,
        plateNumber: moto.plate_number,
        brand: moto.brand,
        modelName: moto.model_name,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memverifikasi akses pelanggan" },
      { status: 500 }
    );
  }
}
