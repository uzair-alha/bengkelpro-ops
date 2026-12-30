import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { getJakartaDateString } from "@/lib/types";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const { data: parts, error } = await supabase
      .from("spare_parts")
      .select("*")
      .eq("is_active", true)
      .order("part_name", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const list = parts ?? [];
    const criticalCount = list.filter(
      (p) => Number(p.current_stock) <= Number(p.minimum_stock)
    ).length;
    const totalInventoryValue = list.reduce(
      (acc, p) => acc + Number(p.cost_price) * Number(p.current_stock),
      0
    );

    return NextResponse.json({
      serverToday: getJakartaDateString(),
      parts: list,
      summary: {
        totalSku: list.length,
        criticalCount,
        totalUnits: list.reduce((acc, p) => acc + Number(p.current_stock), 0),
        totalInventoryValue,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat katalog gudang" },
      { status: 500 }
    );
  }
}
