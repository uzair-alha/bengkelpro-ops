import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { ROLE_LABEL_ID, StaffRole } from "@/lib/types";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const pin = String(body.pin ?? "").trim();
    const requiredRole = String(body.requiredRole ?? "").trim().toUpperCase() as StaffRole;

    if (!email || !pin || !requiredRole) {
      return NextResponse.json(
        { error: "Masukkan email staf dan PIN 4 digit untuk melanjutkan." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const { data: user, error } = await supabase
      .from("users")
      .select("id, email, full_name, phone_number, role, assigned_pit, staff_pin, is_active")
      .eq("email", email)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!user || !user.is_active) {
      return NextResponse.json(
        { error: "Akun staf tidak ditemukan atau sedang nonaktif." },
        { status: 401 }
      );
    }

    if (user.staff_pin !== pin) {
      return NextResponse.json(
        { error: "PIN 4 digit salah. Periksa kembali kredensial akun Anda." },
        { status: 401 }
      );
    }

    if (user.role !== requiredRole) {
      const actualLabel = ROLE_LABEL_ID[user.role as StaffRole] ?? "Divisi Lain";
      const expectedLabel = ROLE_LABEL_ID[requiredRole] ?? "Portal Ini";
      return NextResponse.json(
        {
          error: `Akses ditolak. Akun ini terdaftar sebagai ${actualLabel}, bukan ${expectedLabel}.`,
        },
        { status: 403 }
      );
    }

    return NextResponse.json({
      session: {
        id: user.id,
        email: user.email,
        fullName: user.full_name,
        phoneNumber: user.phone_number,
        role: user.role,
        assignedPit: user.assigned_pit,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memverifikasi akses staf" },
      { status: 500 }
    );
  }
}
