
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Sidebar from "../components/Sidebar";
import OrderReceipt, { type ReceiptOrder } from "../components/OrderReceipt";
import { rupiah } from "../lib/format";
import { calculateOrderTotals } from "../lib/order-pricing";
import { getMenuAvailabilityStatus } from "../lib/menu-availability";
import type { CartItem } from "../types";

type MenuApi = {
  id: string;
  name: string;
  price: number;
  isActive: boolean;
  category: { name: string };
  availableQuantity: number;
};

type MenuKasir = {
  id: number;
  nama: string;
  kategori: string;
  harga: number;
  stokPorsi: number;
  aktif: boolean;
};

type KasirClientProps = {
  user: {
    id: string;
    name: string;
    phone: string | null;
    role: "cashier";
  };
};

export default function KasirClient({ user }: KasirClientProps) {
  const idempotencyAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const [menu, setMenu] = useState<MenuKasir[]>([]);
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [cart, SetCart] = useState<CartItem[]>([]);
  const [meja, setMeja] = useState("Meja 1");
  const [metode, setMetode] = useState<"Tunai" | "QRIS">("Tunai");
  const [pesan, setPesan] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState("Semua");
  const [pencarian, setPencarian] = useState("");
  const [detailMenu, setDetailMenu] = useState<MenuKasir | null>(null);
  const [jumlahDetail, setJumlahDetail] = useState(1);
  const [menyimpanPesanan, setMenyimpanPesanan] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<ReceiptOrder | null>(null);

  const totals = useMemo(
    () => calculateOrderTotals(
      cart.reduce((sum, item) => sum + item.harga * item.jumlah, 0)
    ),
    [cart]
  );
  const kategoriMenu = useMemo(
    () => ["Semua", ...new Set(menu.filter((item) => item.aktif).map((item) => item.kategori))],
    [menu]
  );
  const menuDitampilkan = useMemo(
    () =>
      menu.filter(
        (item) =>
          item.aktif &&
          (kategoriAktif === "Semua" || item.kategori === kategoriAktif) &&
          item.nama.toLocaleLowerCase("id-ID").includes(pencarian.toLocaleLowerCase("id-ID"))
      ),
    [kategoriAktif, menu, pencarian]
  );

  useEffect(() => {
    async function loadMenus() {
      try {
        const response = await fetch("/api/menus");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Gagal mengambil menu");
        }

        const dataMenu = (data as MenuApi[])
          .filter((item) => item.isActive)
          .map((item) => ({
              id: Number(item.id),
              nama: item.name,
              kategori: item.category.name,
              harga: Number(item.price),
              stokPorsi: Number(item.availableQuantity),
              aktif: item.isActive,
            }));

        setMenu(dataMenu);
        setPesan("");
      } catch (error) {
        setMenu([]);
        setPesan(error instanceof Error ? error.message : "Gagal mengambil menu");
      } finally {
        setLoadingMenu(false);
      }
    }

    void loadMenus();
  }, []);

  function bukaDetailMenu(itemId: number) {
    const item = menu.find((m) => m.id === itemId);
    if (!item) return;

    setDetailMenu(item);
    setJumlahDetail(1);
  }

  function TambahMenu(itemId: number, jumlah: number) {
    const item = menu.find((m) => m.id === itemId);
    if (!item || !item.aktif || jumlah <= 0) return;

    const jumlahDiKeranjang = cart.find((c) => c.menuId === itemId)?.jumlah ?? 0;

    if (jumlahDiKeranjang + jumlah > item.stokPorsi) {
      setPesan("Jumlah pesanan melebihi ketersediaan menu.");
      return;
    }

    if (jumlahDiKeranjang > 0) {
      SetCart(
        cart.map((c) =>
          c.menuId === itemId
            ? { ...c, jumlah: c.jumlah + jumlah }
            : c
        )
      );
    } else {
      SetCart([
        ...cart,
        {
          menuId: item.id,
          nama: item.nama,
          harga: item.harga,
          jumlah,
        },
      ]);
    }

    setPesan("");
    setDetailMenu(null);
  }

  function ubahJumlah(itemId: number, jumlahBaru: number) {
    if (jumlahBaru <= 0) {
      SetCart(cart.filter((item) => item.menuId !== itemId));
      return;
    }

    const stok =
      menu.find((item) => item.id === itemId)?.stokPorsi ?? 0;
    if (jumlahBaru > stok) {
      setPesan("Jumlah melebihi stok tersedia.");
      return;
    }

    SetCart(
      cart.map((item) =>
        item.menuId === itemId
          ? { ...item, jumlah: jumlahBaru }
          : item
      )
    );

    setPesan("");
  }

  async function konfirmasiPesanan() {
    if (cart.length === 0) {
      setPesan("Keranjang masih kosong.");
      return;
    }

    const tidakCukup = cart.some((item) => {
      const dataMenu = menu.find((m) => m.id === item.menuId);
      return !dataMenu || item.jumlah > dataMenu.stokPorsi;
    });

    if (tidakCukup) {
      setPesan("Pesanan gagal: Stok tidak mencukupi.");
      return;
    }

    try {
      setMenyimpanPesanan(true);
      const orderRequest = {
        tableNumber: meja.replace("Meja ", ""),
        paymentMethod: metode === "QRIS" ? "qris" : "cash",
        items: cart.map((item) => ({
          menuId: item.menuId,
          quantity: item.jumlah,
        })),
      };
      const fingerprint = JSON.stringify(orderRequest);
      if (idempotencyAttempt.current?.fingerprint !== fingerprint) {
        idempotencyAttempt.current = {
          fingerprint,
          key: crypto.randomUUID(),
        };
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyAttempt.current.key,
        },
        body: JSON.stringify(orderRequest),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Gagal membuat pesanan");
      }

      setReceiptOrder({
        id: String(data.data.id),
        tableNumber: String(data.data.tableNumber),
        subtotal: Number(data.data.subtotal),
        serviceCharge: Number(data.data.serviceCharge),
        taxAmount: Number(data.data.taxAmount),
        total: Number(data.data.total),
        paymentMethod: data.data.paymentMethod,
        status: data.data.status,
        createdAt: data.data.createdAt,
        cashierName: data.data.cashierName || user.name,
        items: data.data.items.map((item: {
          id: string;
          menuName: string;
          quantity: number;
          unitPrice: number;
          subtotal: number;
        }) => ({
          id: String(item.id),
          menuName: item.menuName,
          quantity: Number(item.quantity),
          unitPrice: Number(item.unitPrice),
          subtotal: Number(item.subtotal),
        })),
      });
      SetCart([]);
      idempotencyAttempt.current = null;
      setPesan(`Pesanan ${data.data.id} berhasil dibuat.`);
    } catch (error) {
      setPesan(error instanceof Error ? error.message : "Gagal membuat pesanan");
    } finally {
      setMenyimpanPesanan(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
      <Sidebar role="cashier" activePath="/kasir" userName={user.name} />

      <main className="min-w-0 flex-1">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <div>
            <p className="text-xs font-medium text-amber-700">Kasir / Transaksi</p>
            <h1 className="mt-1 text-lg font-bold text-slate-900">Buat Pesanan</h1>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-700">{user.name}</p>
              <p className="text-xs text-slate-400">Kasir bertugas</p>
            </div>
            <div className="flex size-10 items-center justify-center rounded-full bg-amber-100 font-semibold text-amber-800">
              {user.name.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-[1500px] space-y-5 p-5 sm:p-8">
          <section className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Pilih menu pesanan</h2>
              <p className="mt-1 text-sm text-slate-500">Pilih menu, tentukan meja, lalu konfirmasi pesanan.</p>
            </div>
            <label className="relative block w-full sm:max-w-xs">
              <span className="sr-only">Cari menu</span>
              <span aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-lg text-slate-400">⌕</span>
              <input
                type="search"
                value={pencarian}
                onChange={(event) => setPencarian(event.target.value)}
                placeholder="Cari menu..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
              />
            </label>
          </section>

          {pesan && (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {pesan}
            </div>
          )}

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_370px]">
            <section className="min-w-0">
              <div className="mb-4 flex flex-wrap gap-2" aria-label="Filter kategori menu">
                {kategoriMenu.map((kategori) => (
                  <button
                    key={kategori}
                    type="button"
                    onClick={() => setKategoriAktif(kategori)}
                    aria-pressed={kategoriAktif === kategori}
                    className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                      kategoriAktif === kategori
                        ? "bg-[#172235] text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:text-amber-800"
                    }`}
                  >
                    {kategori}
                  </button>
                ))}
              </div>

              {loadingMenu ? (
                <div className="rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center">
                  <p className="font-semibold text-slate-700">Memuat menu...</p>
                  <p className="mt-1 text-sm text-slate-500">Mengambil data terbaru dari database.</p>
                </div>
              ) : menuDitampilkan.length > 0 ? (
                <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                  {menuDitampilkan.map((item) => {
                    const jumlahDipesan = cart.find((cartItem) => cartItem.menuId === item.id)?.jumlah ?? 0;
                    const statusMenu = getMenuAvailabilityStatus(item.aktif, item.stokPorsi);

                    return (
                      <article key={item.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                        <div className="flex h-28 items-center justify-center bg-gradient-to-br from-amber-50 to-orange-100">
                          <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-white/80 text-2xl shadow-sm">
                            {item.kategori.toLowerCase().includes("kopi") ? "☕" : item.kategori.toLowerCase().includes("teh") ? "🍵" : "🥐"}
                          </span>
                        </div>
                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">{item.nama}</p>
                              <p className="mt-1 text-xs text-slate-500">{item.kategori}</p>
                            </div>
                            {jumlahDipesan > 0 && (
                              <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">
                                {jumlahDipesan} di keranjang
                              </span>
                            )}
                          </div>
                          <div className="mt-auto flex items-end justify-between gap-3 pt-5">
                            <div>
                              <p className="font-bold text-slate-900">{rupiah(item.harga)}</p>
                              <p className={`mt-1 text-xs ${item.stokPorsi > 0 ? "text-slate-400" : "font-medium text-rose-600"}`}>
                                {item.stokPorsi > 0 ? `Tersedia ${item.stokPorsi} porsi` : statusMenu}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => bukaDetailMenu(item.id)}
                              className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-amber-600"
                            >
                              Lihat detail
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                  <p className="font-semibold text-slate-700">Menu tidak ditemukan</p>
                  <p className="mt-1 text-sm text-slate-500">Coba kata kunci atau kategori yang berbeda.</p>
                </div>
              )}
            </section>

            <aside className="rounded-2xl border border-slate-200/80 bg-white shadow-sm xl:sticky xl:top-5">
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="font-bold text-slate-900">Pesanan saat ini</h2>
                  <p className="mt-0.5 text-xs text-slate-500">{cart.reduce((jumlah, item) => jumlah + item.jumlah, 0)} item</p>
                </div>
                <span className="flex size-9 items-center justify-center rounded-xl bg-amber-50 text-sm font-bold text-amber-700">
                  {cart.reduce((jumlah, item) => jumlah + item.jumlah, 0)}
                </span>
              </div>

              <div className="space-y-4 p-5">
                <label className="block text-xs font-semibold text-slate-600">
                  Nomor meja
                  <select
                    value={meja}
                    onChange={(event) => setMeja(event.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-amber-400"
                  >
                    <option>Meja 1</option>
                    <option>Meja 2</option>
                    <option>Meja 4</option>
                    <option>Meja 5</option>
                    <option>Meja 6</option>
                    <option>Meja 7</option>
                    <option>Meja 8</option>
                    <option>Meja 9</option>
                    <option>Meja 10</option>
                  </select>
                </label>

                <div className="max-h-64 space-y-3 overflow-y-auto">
                  {cart.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center">
                      <span aria-hidden="true" className="text-2xl">🛍️</span>
                      <p className="mt-2 text-sm font-medium text-slate-600">Keranjang masih kosong</p>
                      <p className="mt-1 text-xs text-slate-400">Pilih menu untuk mulai membuat pesanan.</p>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div key={item.menuId} className="flex items-center gap-3 border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-lg">☕</div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">{item.nama}</p>
                          <p className="mt-0.5 text-xs text-slate-500">{rupiah(item.harga)}</p>
                          <p className="mt-1 text-xs font-medium text-slate-700">
                            Subtotal: {rupiah(item.harga * item.jumlah)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Kurangi ${item.nama}`}
                            onClick={() => ubahJumlah(item.menuId, item.jumlah - 1)}
                            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          >
                            −
                          </button>
                          <span className="min-w-4 text-center text-sm font-semibold">{item.jumlah}</span>
                          <button
                            type="button"
                            aria-label={`Tambah ${item.nama}`}
                            onClick={() => ubahJumlah(item.menuId, item.jumlah + 1)}
                            className="flex size-7 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                          >
                            +
                          </button>
                        </div>
                        <button
                          type="button"
                          aria-label={`Hapus ${item.nama} dari keranjang`}
                          onClick={() => SetCart(cart.filter((cartItem) => cartItem.menuId !== item.menuId))}
                          className="rounded-lg px-2 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50"
                        >
                          Hapus
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <label className="block text-xs font-semibold text-slate-600">
                  Metode pembayaran
                  <select
                    value={metode}
                    onChange={(event) => setMetode(event.target.value as "Tunai" | "QRIS")}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-amber-400"
                  >
                    <option value="Tunai">Tunai</option>
                    <option value="QRIS">QRIS</option>
                  </select>
                </label>

                <div className="space-y-2 border-t border-dashed border-slate-200 pt-4">
                  <div className="flex justify-between text-sm text-slate-500">
                    <span>Subtotal</span><span>{rupiah(totals.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-slate-500">
                    <span>Service (5%)</span><span>{rupiah(totals.serviceCharge)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-slate-500">
                    <span>Pajak (10%)</span><span>{rupiah(totals.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between text-base font-bold text-slate-900">
                    <span>Total pembayaran</span><span>{rupiah(totals.total)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={konfirmasiPesanan}
                  disabled={cart.length === 0 || menyimpanPesanan}
                  className="w-full rounded-xl bg-[#172235] px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  {menyimpanPesanan ? "Menyimpan pesanan..." : "Konfirmasi Pesanan"}
                </button>
                <p className="text-center text-[11px] leading-5 text-slate-400">
                  Pastikan meja, jumlah item, dan pembayaran sudah sesuai.
                </p>
              </div>
            </aside>
          </div>
        </div>
      </main>

      {detailMenu && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-menu-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-medium text-amber-700">{detailMenu.kategori}</p>
                <h2 id="detail-menu-title" className="mt-1 text-xl font-bold text-slate-900">
                  {detailMenu.nama}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Tutup detail menu"
                onClick={() => setDetailMenu(null)}
                className="rounded-lg px-2 py-1 text-slate-500 hover:bg-slate-100"
              >
                ×
              </button>
            </div>

            <p className="mt-5 text-lg font-bold text-slate-900">{rupiah(detailMenu.harga)}</p>
            <p className={`mt-2 text-sm font-medium ${detailMenu.stokPorsi > 0 ? "text-emerald-700" : "text-rose-600"}`}>
              {detailMenu.stokPorsi > 0
                ? `Tersedia ${detailMenu.stokPorsi} porsi`
                : "Tidak tersedia — stok bahan belum cukup atau resep belum diatur"}
            </p>

            <label className="mt-5 block text-sm font-semibold text-slate-700">
              Jumlah
              <input
                type="number"
                min={1}
                max={detailMenu.stokPorsi}
                value={jumlahDetail}
                onChange={(event) => {
                  const value = Number(event.target.value);
                  setJumlahDetail(Number.isInteger(value) ? value : 1);
                }}
                disabled={detailMenu.stokPorsi === 0}
                className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none focus:border-amber-400 disabled:bg-slate-100"
              />
            </label>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setDetailMenu(null)}
                className="flex-1 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => TambahMenu(detailMenu.id, jumlahDetail)}
                disabled={
                  detailMenu.stokPorsi === 0 ||
                  jumlahDetail < 1 ||
                  jumlahDetail + (cart.find((item) => item.menuId === detailMenu.id)?.jumlah ?? 0) > detailMenu.stokPorsi
                }
                className="flex-1 rounded-xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                Tambahkan ke keranjang
              </button>
            </div>
          </section>
        </div>
      )}

      {receiptOrder && (
        <OrderReceipt
          order={receiptOrder}
          onClose={() => setReceiptOrder(null)}
        />
      )}
    </div>
  );
}
