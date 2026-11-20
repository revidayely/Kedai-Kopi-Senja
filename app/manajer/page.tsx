import Link from "next/link";
import Sidebar from "@/app/components/Sidebar";
import { requireRole } from "@/app/lib/authorization";
import { prisma } from "@/app/lib/prisma";
import { rupiah } from "@/app/lib/format";

export const instant = false;

const formatTanggal = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "full",
  timeZone: "Asia/Jakarta",
});

const formatWaktu = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Jakarta",
});

const formatJumlah = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 3,
});

const labelStatus: Record<string, string> = {
  baru: "Baru",
  diproses: "Diproses",
  selesai: "Selesai",
  dibatalkan: "Dibatalkan",
};

function getRentangHariIni() {
  const tanggalJakarta = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(new Date());
  const mulai = new Date(`${tanggalJakarta}T00:00:00+07:00`);

  return {
    gte: mulai,
    lt: new Date(mulai.getTime() + 24 * 60 * 60 * 1000),
  };
}

export default async function ManajerPage() {
  const user = await requireRole("manager");
  const rentangHariIni = getRentangHariIni();

  const [menuTersedia, transaksiHariIni, bahanMenipis, pesananTerbaru, semuaStok] =
    await Promise.all([
      prisma.menu.count({
        where: { isActive: true, deletedAt: null },
      }),
      prisma.order.aggregate({
        where: {
          createdAt: rentangHariIni,
          status: { not: "dibatalkan" },
        },
        _count: { _all: true },
        _sum: { total: true },
      }),
      prisma.ingredient.findMany({
        where: { stock: { lte: prisma.ingredient.fields.minimumStock } },
        orderBy: { stock: "asc" },
        take: 5,
        select: {
          id: true,
          name: true,
          stock: true,
          unit: true,
          minimumStock: true,
        },
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          tableNumber: true,
          total: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.ingredient.findMany({
        select: { stock: true, costPerUnit: true },
      }),
    ]);

  const nilaiPersediaan = semuaStok.reduce(
    (total, bahan) => total + Number(bahan.stock) * Number(bahan.costPerUnit),
    0
  );
  const ringkasan = [
    {
      label: "Penjualan Hari Ini",
      nilai: rupiah(Number(transaksiHariIni._sum.total ?? 0)),
      keterangan: "Total pesanan selain yang dibatalkan",
      warna: "bg-emerald-50 text-emerald-700",
    },
    {
      label: "Transaksi Hari Ini",
      nilai: String(transaksiHariIni._count._all),
      keterangan: "Pesanan masuk hari ini",
      warna: "bg-blue-50 text-blue-700",
    },
    {
      label: "Menu Tersedia",
      nilai: String(menuTersedia),
      keterangan: "Menu aktif dan tidak dihapus",
      warna: "bg-violet-50 text-violet-700",
    },
    {
      label: "Nilai Persediaan",
      nilai: rupiah(nilaiPersediaan),
      keterangan: "Perkiraan nilai stok bahan saat ini",
      warna: "bg-amber-50 text-amber-700",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
      <Sidebar role="manager" activePath="/manajer" userName={user.name} />

      <main className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div>
            <p className="text-xs font-medium text-amber-700">Manager / Dashboard</p>
            <h1 className="mt-1 text-lg font-bold text-slate-900">
              Ringkasan Operasional
            </h1>
          </div>
          <p className="text-sm capitalize text-slate-500">
            {formatTanggal.format(new Date())}
          </p>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
          <section>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Selamat datang, {user.name}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Berikut kondisi penjualan, menu, dan persediaan kedai.
            </p>
          </section>

          <section
            aria-label="Ringkasan toko dari database"
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {ringkasan.map((item) => (
              <article
                key={item.label}
                className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm"
              >
                <p className="text-sm font-medium text-slate-500">{item.label}</p>
                <p className="mt-3 break-words text-2xl font-bold tracking-tight text-slate-900">
                  {item.nilai}
                </p>
                <p className="mt-3 inline-flex rounded-full px-2.5 py-1 text-xs font-medium">
                  <span className={`rounded-full px-2.5 py-1 ${item.warna}`}>
                    {item.keterangan}
                  </span>
                </p>
              </article>
            ))}
          </section>

          <section className="grid gap-6 xl:grid-cols-2">
            <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 className="font-bold text-slate-900">Stok Perlu Perhatian</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Bahan dengan stok sama dengan atau di bawah minimum.
                  </p>
                </div>
                <Link
                  href="/manajer/bahan"
                  className="shrink-0 text-sm font-semibold text-amber-700 hover:text-amber-800"
                >
                  Buka bahan
                </Link>
              </div>

              {bahanMenipis.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500 sm:px-6">
                  Tidak ada bahan yang stoknya menipis.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {bahanMenipis.map((bahan) => (
                    <div
                      key={bahan.id.toString()}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 sm:px-6"
                    >
                      <p className="font-medium text-slate-800">{bahan.name}</p>
                      <p className="text-sm text-slate-600">
                        <span className="font-semibold text-rose-600">
                          {formatJumlah.format(Number(bahan.stock))} {bahan.unit}
                        </span>
                        <span className="text-slate-400">
                          {" "}· minimum {formatJumlah.format(Number(bahan.minimumStock))} {bahan.unit}
                        </span>
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </article>

            <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
                <div>
                  <h2 className="font-bold text-slate-900">Pesanan Terbaru</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Lima transaksi terakhir dari database.
                  </p>
                </div>
              </div>

              {pesananTerbaru.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-slate-500 sm:px-6">
                  Belum ada pesanan.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-5 py-3 sm:px-6">Pesanan</th>
                        <th className="px-5 py-3">Waktu</th>
                        <th className="px-5 py-3">Total</th>
                        <th className="px-5 py-3 sm:px-6">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pesananTerbaru.map((pesanan) => (
                        <tr key={pesanan.id.toString()} className="transition-colors hover:bg-slate-50/80">
                          <td className="whitespace-nowrap px-5 py-4 sm:px-6">
                            <span className="block font-semibold text-slate-800">
                              CS-{pesanan.id.toString().padStart(6, "0")}
                            </span>
                            <span className="mt-0.5 block text-xs text-slate-400">
                              Meja {pesanan.tableNumber}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 text-slate-500">
                            {formatWaktu.format(pesanan.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800">
                            {rupiah(Number(pesanan.total))}
                          </td>
                          <td className="px-5 py-4 sm:px-6">
                            <span
                              className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
                                pesanan.status === "selesai"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : pesanan.status === "dibatalkan"
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {labelStatus[pesanan.status] ?? pesanan.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
          </section>
        </div>
      </main>
    </div>
  );
}
