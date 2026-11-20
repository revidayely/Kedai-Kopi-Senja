import Link from "next/link";
import Sidebar from "@/app/components/Sidebar";
import { requireRole } from "@/app/lib/authorization";
import { getDefaultSalesDates, getSalesReport, parseSalesDateRange } from "@/app/lib/sales-report";
import { rupiah } from "@/app/lib/format";

export const instant = false;

const dateTimeFormat = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

const statusLabels: Record<string, string> = {
  baru: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

const paymentLabels: Record<string, string> = {
  cash: "Tunai",
  qris: "QRIS",
  card: "Kartu",
};

type ReportSearchParams = {
  from?: string | string[];
  to?: string | string[];
};

function getSingleValue(value: string | string[] | undefined) {
  return typeof value === "string" ? value : undefined;
}

export default async function SalesReportPage({
  searchParams,
}: {
  searchParams: Promise<ReportSearchParams>;
}) {
  const user = await requireRole("manager");
  const params = await searchParams;
  const defaults = getDefaultSalesDates();
  const from = getSingleValue(params.from) ?? defaults.startDate;
  const to = getSingleValue(params.to) ?? defaults.endDate;
  const range = parseSalesDateRange(from, to);
  const report = range ? await getSalesReport(range) : null;
  const exportHref = range
    ? `/api/reports/sales?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
    : undefined;

  return (
    <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
      <Sidebar role="manager" activePath="/manajer/laporan" userName={user.name} />

      <main className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div>
            <p className="text-xs font-medium text-amber-700">Manager / Laporan</p>
            <h1 className="mt-1 text-lg font-bold text-slate-900">Laporan Penjualan</h1>
          </div>
          <Link href="/manajer" className="text-sm font-semibold text-amber-700 hover:text-amber-800">
            Kembali ke dashboard
          </Link>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
          <section>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Ringkasan penjualan
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Pilih rentang tanggal untuk melihat transaksi dan omzet kedai.
            </p>
          </section>

          <form
            action="/manajer/laporan"
            className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Dari tanggal
              <input
                type="date"
                name="from"
                required
                defaultValue={from}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Sampai tanggal
              <input
                type="date"
                name="to"
                required
                defaultValue={to}
                className="rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
            <button
              type="submit"
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Tampilkan laporan
            </button>
            {exportHref && (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`${exportHref}&format=pdf`}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Unduh PDF
                </a>
                <a
                  href={`${exportHref}&format=xlsx`}
                  className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Unduh Spreadsheet (.xlsx)
                </a>
              </div>
            )}
          </form>

          {!range ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              Rentang tanggal tidak valid. Pastikan tanggal awal tidak melewati tanggal akhir.
            </p>
          ) : report ? (
            <>
              <p className="text-sm text-slate-500">
                Periode {range.startDate} sampai {range.endDate}. Omzet menghitung pesanan yang belum dibatalkan.
              </p>

              <section aria-label="Ringkasan laporan penjualan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Omzet", value: rupiah(report.summary.revenue), note: "Tidak termasuk pesanan dibatalkan" },
                  { label: "Transaksi", value: String(report.summary.orderCount), note: "Semua pesanan selain dibatalkan" },
                  { label: "Pesanan selesai", value: String(report.summary.completedCount), note: "Status selesai" },
                  { label: "Laba kotor", value: rupiah(report.summary.grossProfit), note: "Penjualan menu dikurangi HPP snapshot" },
                ].map((item) => (
                  <article key={item.label} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                    <p className="text-sm font-medium text-slate-500">{item.label}</p>
                    <p className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-900">{item.value}</p>
                    <p className="mt-2 text-xs text-slate-500">{item.note}</p>
                  </article>
                ))}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <h3 className="font-bold text-slate-900">Penjualan dan margin per menu</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    HPP menggunakan snapshot resep dan harga bahan saat pesanan dibuat.
                  </p>
                </div>
                {report.menuSales.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-slate-500">
                    Belum ada penjualan menu pada periode ini.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-5 py-3 sm:px-6">Menu</th>
                          <th className="px-5 py-3 text-right">Terjual</th>
                          <th className="px-5 py-3 text-right">Penjualan</th>
                          <th className="px-5 py-3 text-right">HPP</th>
                          <th className="px-5 py-3 text-right">Laba kotor</th>
                          <th className="px-5 py-3 text-right sm:px-6">Margin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {report.menuSales.map((item) => (
                          <tr key={`${item.menuId}:${item.menuName}`}>
                            <td className="px-5 py-4 font-medium text-slate-800 sm:px-6">{item.menuName}</td>
                            <td className="px-5 py-4 text-right text-slate-600">{item.quantity}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-right text-slate-600">{rupiah(item.revenue)}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-right text-slate-600">{rupiah(item.hpp)}</td>
                            <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-800">{rupiah(item.grossProfit)}</td>
                            <td className="px-5 py-4 text-right text-slate-600 sm:px-6">{item.marginPercent.toLocaleString("id-ID")}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <h3 className="font-bold text-slate-900">Bahan baku menipis</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Stok saat ini sama dengan atau di bawah batas minimum.
                  </p>
                </div>
                {report.lowStockIngredients.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-500">
                    Tidak ada bahan baku yang menipis.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-5 py-3 sm:px-6">Bahan</th>
                          <th className="px-5 py-3 text-right">Stok saat ini</th>
                          <th className="px-5 py-3 text-right sm:px-6">Stok minimum</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {report.lowStockIngredients.map((ingredient) => (
                          <tr key={ingredient.id}>
                            <td className="px-5 py-4 font-medium text-slate-800 sm:px-6">{ingredient.name}</td>
                            <td className="px-5 py-4 text-right font-semibold text-rose-700">
                              {ingredient.stock.toLocaleString("id-ID")} {ingredient.unit}
                            </td>
                            <td className="px-5 py-4 text-right text-slate-600 sm:px-6">
                              {ingredient.minimumStock.toLocaleString("id-ID")} {ingredient.unit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                <div className="border-b border-slate-100 px-5 py-4 sm:px-6">
                  <h3 className="font-bold text-slate-900">Rincian transaksi</h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {report.orders.length} transaksi ditemukan pada periode ini.
                  </p>
                </div>
                {report.orders.length === 0 ? (
                  <p className="px-5 py-10 text-center text-sm text-slate-500">
                    Belum ada transaksi pada rentang tanggal yang dipilih.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-5 py-3 sm:px-6">Pesanan</th>
                          <th className="px-5 py-3">Tanggal dan waktu</th>
                          <th className="px-5 py-3">Kasir</th>
                          <th className="px-5 py-3">Pembayaran</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right sm:px-6">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {report.orders.map((order) => (
                          <tr key={order.id} className="hover:bg-slate-50/80">
                            <td className="whitespace-nowrap px-5 py-4 sm:px-6">
                              <span className="block font-semibold text-slate-800">
                                CS-{order.id.padStart(6, "0")}
                              </span>
                              <span className="mt-0.5 block text-xs text-slate-400">
                                Meja {order.tableNumber}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                              {dateTimeFormat.format(order.createdAt)}
                            </td>
                            <td className="px-5 py-4 text-slate-600">{order.cashierName}</td>
                            <td className="px-5 py-4 text-slate-600">
                              {paymentLabels[order.paymentMethod] ?? order.paymentMethod}
                            </td>
                            <td className="px-5 py-4">
                              <span
                                className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                                  order.status === "selesai"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : order.status === "dibatalkan"
                                      ? "bg-rose-50 text-rose-700"
                                      : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {statusLabels[order.status] ?? order.status}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-800 sm:px-6">
                              {rupiah(order.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
