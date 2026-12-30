import { NextRequest, NextResponse } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";
import { logActivity } from "@/lib/server-helpers";
import { PaymentMethod, PAYMENT_METHOD_LABEL } from "@/lib/types";

const VALID_METHODS: PaymentMethod[] = ["QRIS", "CASH", "DEBIT_TRANSFER"];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const workOrderId = String(body.workOrderId ?? "").trim();
    const cashierId = String(body.cashierId ?? "").trim();
    const cashierName = String(body.cashierName ?? "Admin & Kasir").trim();
    const paymentMethod = String(body.paymentMethod ?? "QRIS").toUpperCase() as PaymentMethod;
    const discountAmount = Math.max(0, Number(body.discountAmount) || 0);

    if (!workOrderId || !cashierId || !VALID_METHODS.includes(paymentMethod)) {
      return NextResponse.json(
        { error: "Data SPK, kasir, dan metode pembayaran wajib lengkap." },
        { status: 400 }
      );
    }

    const supabase = createServerSupabase();

    const { data: wo, error: woErr } = await supabase
      .from("work_orders")
      .select(
        `
        *,
        motorcycles(plate_number, brand, model_name),
        customers(full_name),
        service_packages(base_price),
        work_order_services(service_fee),
        work_order_parts(quantity, unit_price, status)
      `
      )
      .eq("id", workOrderId)
      .maybeSingle();

    if (woErr || !wo) {
      return NextResponse.json({ error: "SPK tidak ditemukan." }, { status: 404 });
    }

    if (wo.status === "COMPLETED") {
      return NextResponse.json(
        { error: "SPK ini sudah lunas dibayar sebelumnya." },
        { status: 409 }
      );
    }

    const services = (wo.work_order_services ?? []) as Array<{ service_fee: number }>;
    const parts = (wo.work_order_parts ?? []) as Array<{
      quantity: number;
      unit_price: number;
      status: string;
    }>;

    const pkg = Array.isArray(wo.service_packages)
      ? wo.service_packages[0]
      : wo.service_packages;

    const subtotalServices =
      pkg?.base_price ??
      (services.reduce((a, b) => a + Number(b.service_fee), 0) ||
        Number(wo.initial_estimate_idr || 0));

    const subtotalParts = parts
      .filter((p) => p.status === "ISSUED")
      .reduce((a, b) => a + Number(b.unit_price) * Number(b.quantity), 0);

    const grandTotal = Math.max(0, subtotalServices + subtotalParts - discountAmount);

    const { data: invNumData, error: rpcErr } = await supabase.rpc(
      "next_invoice_number"
    );
    const invoiceNumber =
      !rpcErr && invNumData
        ? String(invNumData)
        : `INV-2026-${Math.floor(1000 + Math.random() * 8999)}`;

    const nowIso = new Date().toISOString();

    const { data: invoice, error: invErr } = await supabase
      .from("invoices")
      .insert({
        invoice_number: invoiceNumber,
        work_order_id: workOrderId,
        subtotal_services: subtotalServices,
        subtotal_parts: subtotalParts,
        discount_amount: discountAmount,
        grand_total: grandTotal,
        payment_method: paymentMethod,
        cashier_id: cashierId,
        paid_at: nowIso,
      })
      .select("*")
      .single();

    if (invErr || !invoice) {
      return NextResponse.json(
        { error: invErr?.message || "Gagal menerbitkan nota pembayaran" },
        { status: 500 }
      );
    }

    await supabase
      .from("work_orders")
      .update({
        status: "COMPLETED",
        final_total_idr: grandTotal,
        completed_at: wo.completed_at || nowIso,
        updated_at: nowIso,
      })
      .eq("id", workOrderId);

    const moto = Array.isArray(wo.motorcycles) ? wo.motorcycles[0] : wo.motorcycles;

    await logActivity({
      actorRole: "Admin & Kasir",
      actorName: cashierName,
      actionType: "INVOICE_PAID",
      summary: `Pelunasan ${invoiceNumber} (${wo.spk_number} - ${moto?.plate_number ?? ""}) senilai Rp ${grandTotal.toLocaleString("id-ID")} melalui ${PAYMENT_METHOD_LABEL[paymentMethod]}.`,
    });

    return NextResponse.json({ invoice, invoiceNumber }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memproses pelunasan kasir" },
      { status: 500 }
    );
  }
}
