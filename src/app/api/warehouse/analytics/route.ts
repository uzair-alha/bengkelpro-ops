import { NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { formatPartCategoryLabel, getJakartaDateString } from "@/lib/types";

export async function GET() {
  try {
    const supabase = createServerSupabase();
    const today = getJakartaDateString();
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

    const [partsRes, issuedRes] = await Promise.all([
      supabase
        .from("spare_parts")
        .select("*")
        .eq("is_active", true)
        .order("part_name", { ascending: true }),
      supabase
        .from("work_order_parts")
        .select(
          "id, spare_part_id, quantity, unit_price, issued_at, spare_parts(id, sku, part_name, rack_location, unit, current_stock, minimum_stock)"
        )
        .eq("status", "ISSUED")
        .gte("issued_at", thirtyDaysAgo),
    ]);

    if (partsRes.error) {
      return NextResponse.json({ error: partsRes.error.message }, { status: 500 });
    }

    const parts = partsRes.data ?? [];
    const issuedList = issuedRes.data ?? [];

    let totalUnits = 0;
    let totalCostValue = 0;
    let totalRetailValue = 0;
    let criticalCount = 0;
    let warningCount = 0;
    let restockEstimateCost = 0;

    const categoryMap = new Map<
      string,
      {
        category: string;
        label: string;
        skuCount: number;
        totalUnits: number;
        costValue: number;
        criticalCount: number;
      }
    >();

    const restockPriority: Array<{
      id: string;
      sku: string;
      part_name: string;
      categoryLabel: string;
      rack_location: string;
      unit: string;
      current_stock: number;
      minimum_stock: number;
      ratioPct: number;
      status: "CRITICAL" | "WARNING";
      suggestedOrderQty: number;
      estimatedCost: number;
    }> = [];

    for (const p of parts) {
      const stock = Number(p.current_stock ?? 0);
      const minStock = Math.max(1, Number(p.minimum_stock ?? 1));
      const cost = Number(p.cost_price ?? 0);
      const sell = Number(p.selling_price ?? 0);
      const isCritical = stock <= minStock;
      const isWarning = !isCritical && stock <= Math.ceil(minStock * 1.5);

      totalUnits += stock;
      totalCostValue += stock * cost;
      totalRetailValue += stock * sell;
      if (isCritical) criticalCount += 1;
      if (isWarning) warningCount += 1;

      const catKey = String(p.category || "LAINNYA");
      const existingCat = categoryMap.get(catKey) ?? {
        category: catKey,
        label: formatPartCategoryLabel(catKey),
        skuCount: 0,
        totalUnits: 0,
        costValue: 0,
        criticalCount: 0,
      };
      existingCat.skuCount += 1;
      existingCat.totalUnits += stock;
      existingCat.costValue += stock * cost;
      if (isCritical) existingCat.criticalCount += 1;
      categoryMap.set(catKey, existingCat);

      if (isCritical || isWarning) {
        const targetStock = Math.max(minStock * 2, minStock + 5);
        const suggestedOrderQty = Math.max(1, targetStock - stock);
        const estimatedCost = suggestedOrderQty * cost;
        if (isCritical) restockEstimateCost += estimatedCost;
        restockPriority.push({
          id: p.id,
          sku: p.sku,
          part_name: p.part_name,
          categoryLabel: formatPartCategoryLabel(catKey),
          rack_location: p.rack_location,
          unit: p.unit,
          current_stock: stock,
          minimum_stock: minStock,
          ratioPct: Math.min(100, Math.round((stock / (minStock * 2)) * 100)),
          status: isCritical ? "CRITICAL" : "WARNING",
          suggestedOrderQty,
          estimatedCost,
        });
      }
    }

    restockPriority.sort(
      (a, b) =>
        (a.status === "CRITICAL" ? 0 : 1) - (b.status === "CRITICAL" ? 0 : 1) ||
        a.current_stock / a.minimum_stock - b.current_stock / b.minimum_stock
    );

    const byCategory = Array.from(categoryMap.values()).sort((a, b) => b.costValue - a.costValue);

    let issued7dUnits = 0;
    let issued7dValue = 0;
    let issued7dRequests = 0;

    const fastMovingMap = new Map<
      string,
      {
        id: string;
        sku: string;
        part_name: string;
        rack_location: string;
        unit: string;
        totalIssuedQty: number;
        totalIssuedValue: number;
        current_stock: number;
        minimum_stock: number;
      }
    >();

    for (const row of issuedList) {
      const qty = Number(row.quantity ?? 0);
      const val = qty * Number(row.unit_price ?? 0);
      if (row.issued_at && row.issued_at >= sevenDaysAgo) {
        issued7dUnits += qty;
        issued7dValue += val;
        issued7dRequests += 1;
      }

      const sp = Array.isArray(row.spare_parts) ? row.spare_parts[0] : row.spare_parts;
      if (!sp) continue;
      const cur = fastMovingMap.get(sp.id) ?? {
        id: sp.id,
        sku: sp.sku,
        part_name: sp.part_name,
        rack_location: sp.rack_location,
        unit: sp.unit,
        totalIssuedQty: 0,
        totalIssuedValue: 0,
        current_stock: Number(sp.current_stock ?? 0),
        minimum_stock: Number(sp.minimum_stock ?? 0),
      };
      cur.totalIssuedQty += qty;
      cur.totalIssuedValue += val;
      fastMovingMap.set(sp.id, cur);
    }

    const fastMoving = Array.from(fastMovingMap.values())
      .sort((a, b) => b.totalIssuedQty - a.totalIssuedQty || b.totalIssuedValue - a.totalIssuedValue)
      .slice(0, 6);

    const healthyCount = Math.max(0, parts.length - criticalCount - warningCount);

    return NextResponse.json({
      serverToday: today,
      summary: {
        totalSku: parts.length,
        healthyCount,
        warningCount,
        criticalCount,
        totalUnits,
        totalCostValue,
        totalRetailValue,
        potentialMargin: Math.max(0, totalRetailValue - totalCostValue),
        restockEstimateCost,
        issued7dUnits,
        issued7dValue,
        issued7dRequests,
      },
      byCategory,
      fastMoving,
      restockPriority,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat analitik stok gudang" },
      { status: 500 }
    );
  }
}
