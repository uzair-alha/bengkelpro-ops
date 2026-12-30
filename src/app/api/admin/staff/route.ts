import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";
import { ROLE_LABEL_ID, StaffRole } from "@/lib/types";

const VALID_ROLES: StaffRole[] = ["ADVISOR", "MECHANIC", "PARTS", "ADMIN"];

export async function GET() {
  const supabase = createServerSupabase();
  const { data, error } = await supabase
    .from("users")
    .select("id, email, full_name, phone_number, role, assigned_pit, staff_pin, is_active, created_at")
    .order("role", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ staff: data ?? [] });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email ?? "").trim().toLowerCase();
    const fullName = String(body.full_name ?? "").trim();
    const phoneNumber = String(body.phone_number ?? "080000000199").trim();
    const role = String(body.role ?? "MECHANIC").toUpperCase() as StaffRole;
    const assignedPit = String(body.assigned_pit ?? "").trim() || null;
    const staffPin = String(body.staff_pin ?? "").trim();
    const actorName = String(body.actorName ?? "Admin & Kasir").trim();

    if (!email || !fullName || !VALID_ROLES.includes(role) || staffPin.length !== 4) {
      return NextResponse.json(
        { error: "Email, nama lengkap, peran, dan PIN 4 digit wajib diisi dengan benar." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();
    const { data, error } = await supabase
      .from("users")
      .insert({
        email,
        full_name: fullName,
        phone_number: phoneNumber,
        role,
        assigned_pit: assignedPit,
        staff_pin: staffPin,
        is_active: true,
      })
      .select("id, email, full_name, phone_number, role, assigned_pit, staff_pin, is_active")
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json(
          { error: `Email ${email} sudah terdaftar untuk akun karyawan lain.` },
          { status: 409 }
        );
      }
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "STAFF_CREATED",
      summary: `Mendaftarkan karyawan baru ${fullName} sebagai ${ROLE_LABEL_ID[role]}${assignedPit ? ` (${assignedPit})` : ""}.`,
    });

    return NextResponse.json({ staff: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menambahkan karyawan" },
      { status: 500 }
    );
  }
}
