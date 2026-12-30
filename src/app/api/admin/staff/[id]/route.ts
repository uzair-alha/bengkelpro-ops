import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";
import { StaffRole } from "@/lib/types";

const VALID_ROLES: StaffRole[] = ["ADVISOR", "MECHANIC", "PARTS", "ADMIN"];

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const actorName = String(body.actorName ?? "Admin & Kasir").trim();

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (body.full_name !== undefined) patch.full_name = String(body.full_name).trim();
    if (body.phone_number !== undefined) patch.phone_number = String(body.phone_number).trim();
    if (body.role !== undefined && VALID_ROLES.includes(String(body.role).toUpperCase() as StaffRole)) {
      patch.role = String(body.role).toUpperCase();
    }
    if (body.assigned_pit !== undefined)
      patch.assigned_pit = String(body.assigned_pit ?? "").trim() || null;
    if (body.staff_pin !== undefined && String(body.staff_pin).trim().length === 4) {
      patch.staff_pin = String(body.staff_pin).trim();
    }
    if (body.is_active !== undefined) patch.is_active = Boolean(body.is_active);

    const supabase = createServerSupabase();
    const { data, error } = await supabase
      .from("users")
      .update(patch)
      .eq("id", id)
      .select("id, email, full_name, phone_number, role, assigned_pit, staff_pin, is_active")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "STAFF_UPDATED",
      summary: `Memperbarui profil karyawan ${data.full_name} (${data.assigned_pit || "Non-Pit"}).`,
    });

    return NextResponse.json({ staff: data });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui data karyawan" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const currentAdminId = req.nextUrl.searchParams.get("currentAdminId");
    const actorName = req.nextUrl.searchParams.get("actorName") || "Admin & Kasir";

    if (currentAdminId && currentAdminId === id) {
      return NextResponse.json(
        { error: "Akun Admin yang sedang aktif digunakan tidak dapat dihapus." },
        { status: 409 }
      );
    }

    const supabase = createServerSupabase();

    // Check FK references across work_orders, inspections, invoices, work_order_parts
    const [woCount, inspCount, invCount] = await Promise.all([
      supabase
        .from("work_orders")
        .select("id", { count: "exact", head: true })
        .or(`mechanic_id.eq.${id},advisor_id.eq.${id}`),
      supabase
        .from("physical_inspections")
        .select("id", { count: "exact", head: true })
        .eq("advisor_id", id),
      supabase
        .from("invoices")
        .select("id", { count: "exact", head: true })
        .eq("cashier_id", id),
    ]);

    if ((woCount.count ?? 0) > 0 || (inspCount.count ?? 0) > 0 || (invCount.count ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            "Akun karyawan ini tidak dapat dihapus karena memiliki riwayat SPK, inspeksi, atau transaksi kasir. Nonaktifkan akunnya melalui tombol Edit.",
        },
        { status: 409 }
      );
    }

    const { data: deleted, error } = await supabase
      .from("users")
      .delete()
      .eq("id", id)
      .select("full_name, email")
      .maybeSingle();

    if (error) return NextResponse.json({ error: error.message }, { status: 409 });

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName,
      actionType: "STAFF_DELETED",
      summary: `Menghapus akun karyawan ${deleted?.full_name ?? id} (${deleted?.email ?? ""}).`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal menghapus karyawan" },
      { status: 500 }
    );
  }
}
