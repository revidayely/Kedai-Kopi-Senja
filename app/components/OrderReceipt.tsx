"use client";

import type { ReactNode } from "react";
import { rupiah } from "@/app/lib/format";

export type ReceiptOrder = {
  id: string;
  tableNumber: string;
  subtotal: number;
  serviceCharge: number;
  taxAmount: number;
  total: number;
  paymentMethod: "cash" | "qris" | "card";
  status: "baru" | "diproses" | "selesai" | "dibatalkan";
  createdAt: string;
  cashierName: string;
  items: Array<{
    id: string;
    menuName: string;
    quantity: number;
    unitPrice: number;
    subtotal: number;
  }>;
};

type OrderReceiptProps = {
  order: ReceiptOrder;
  onClose: () => void;
  actions?: ReactNode;
};

function nomorPesanan(id: string) {
  return `CS-${id.padStart(6, "0")}`;
}

export default function OrderReceipt({
  order,
  onClose,
  actions,
}: OrderReceiptProps) {
  const waktu = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(order.createdAt));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #receipt-print,
          #receipt-print * {
            visibility: visible !important;
          }
          #receipt-print {
            position: fixed !important;
            inset: 0 auto auto 0 !important;
            width: 80mm !important;
            max-width: 80mm !important;
            margin: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: visible !important;
          }
          .receipt-no-print {
            display: none !important;
          }
          @page {
            margin: 5mm;
            size: auto;
          }
        }
      `}</style>

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl"
      >
        <div id="receipt-print" className="p-6 text-slate-900">
          <div className="text-center">
            <h2 id="receipt-title" className="text-xl font-bold tracking-wide">
              CAFE SENJA
            </h2>
            <p className="mt-1 text-xs text-slate-500">Bukti transaksi</p>
          </div>

          <div className="my-4 border-y border-dashed border-slate-300 py-3 text-xs">
            <div className="flex justify-between gap-3">
              <span>Nomor pesanan</span>
              <strong>{nomorPesanan(order.id)}</strong>
            </div>
            <div className="mt-1 flex justify-between gap-3">
              <span>Tanggal</span>
              <span>{waktu}</span>
            </div>
            <div className="mt-1 flex justify-between gap-3">
              <span>Meja</span>
              <span>{order.tableNumber}</span>
            </div>
            <div className="mt-1 flex justify-between gap-3">
              <span>Kasir</span>
              <span>{order.cashierName}</span>
            </div>
          </div>

          <div className="space-y-3">
            {order.items.map((item) => (
              <div key={item.id}>
                <p className="text-sm font-semibold">{item.menuName}</p>
                <div className="flex justify-between gap-3 text-xs text-slate-600">
                  <span>
                    {item.quantity} x {rupiah(item.unitPrice)}
                  </span>
                  <span>{rupiah(item.subtotal)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-dashed border-slate-300 pt-3">
            <div className="flex justify-between text-xs text-slate-600">
              <span>Pembayaran</span>
              <span>
                {order.paymentMethod === "qris"
                  ? "QRIS"
                  : order.paymentMethod === "card"
                    ? "Kartu"
                    : "Tunai"}
              </span>
            </div>
            <div className="mt-2 flex justify-between text-xs text-slate-600">
              <span>Subtotal</span>
              <span>{rupiah(order.subtotal)}</span>
            </div>
            <div className="mt-1 flex justify-between text-xs text-slate-600">
              <span>Service (5%)</span>
              <span>{rupiah(order.serviceCharge)}</span>
            </div>
            <div className="mt-1 flex justify-between text-xs text-slate-600">
              <span>Pajak (10%)</span>
              <span>{rupiah(order.taxAmount)}</span>
            </div>
            <div className="mt-2 flex justify-between text-base font-bold">
              <span>Total</span>
              <span>{rupiah(order.total)}</span>
            </div>
          </div>

          <p className="mt-5 text-center text-xs text-slate-500">
            Terima kasih telah berkunjung
          </p>
        </div>

        <div className="receipt-no-print flex flex-wrap justify-end gap-2 border-t border-slate-100 px-5 py-4">
          {actions}
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl bg-[#172235] px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Cetak struk
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
          >
            Tutup
          </button>
        </div>
      </section>
    </div>
  );
}
