"use client";

import { use, useMemo, useState } from "react";
import Siderbar from "../components/Sidebar";
import { MenuAwal } from "../lib/moc-data";
import { rupiah } from "../lib/format";
import type { CartItem, Order } from "../types";

export default function KasirPage() {
    const [menu, SetMenu] = useState(MenuAwal);
    const [cart, SetCart] = useState<CartItem[]>([]);
    const [meja, setMeja] = useState("Meja 1");
    const [metode, setMetode] = useState<"Tunai" | "QRIS">("Tunai");
    const [pesan, setPesan] = useState("");

    const total = useMemo(
        () => cart.reduce((sum, item)=> sum + item.harga * item.jumlah, 0 ),
        [cart]
    );

    function TambahMenu(itemId: number) {
        const item = menu.find((m) => m.id === itemId);
        if (!item || !item.aktif) return;

        const dikeranjang = cart.find((c) => c.menuId === itemId)
        const jumlahSaatIni = dikeranjang?.jumlah ?? 0;
        if (jumlahSaatIni >= item.stokPorsi) {
            setPesan("Stok Menu tidak mencukupi.");
            return;
        }
        if (dikeranjang) {
            SetCart(cart.map((c) =>
            c.menuId === itemId ? {...c, jumlah: c.jumlah + 1 }:c
        ));

        }  else {
            SetCart([...cart, {
                menuId: item.id,
                nama: item.nama,
                harga: item.harga,
                jumlah: 1,
             }]);

        }
        setPesan("");
    }
    function ubahJumlah(itemId:number,jumlahBaru: number) {
        if(jumlahBaru <= 0) {
            SetCart(cart.filter((item)=> item.menuId !== itemId));
            return
        }
        const stok = menu.find((item)=> item.id === itemId) ?.stokPorsi ?? 0;
        if (jumlahBaru > stok) {
            setPesan("jumlah meleibihi stok tersedia");
            return
        }
        SetCart(cart.map((item) =>
            item.menuId === itemId ? { ...item, jumlah: jumlahBaru } : item
        ));
        setPesan("");
    }
    
    function konfirmasiPesanan() {
        if(cart.length === 0) {
            setPesan("Keranjang masih kosong.");
            return
        }
        const tidakCukup = cart.some((item) => {
            const dataMenu = menu.find((m) => m.id === item.menuId);
            return !dataMenu || item.jumlah > dataMenu.stokPorsi;
        });
        if (tidakCukup) {
            setPesan("Pesanan Gagal: Stok tidak mencukupi.")
            return
        };
        const orderBaru: Order= {
            id: `CS-${Date.now()}`,
            meja,
            items: cart,
            total,
            metodePembayaran: metode,
            status: "Baru",
            DibuatPada: new Date(). toLocaleDateString("id-ID")
        }

        const dataLama = JSON.parse(
            localStorage.getItem("Kedai Kopi Senja-orders") || "[]"
        ) as Order;
        localStorage.setItem(
            "Kedai kopi senja-orders",
            JSON.stringify([orderBaru, ...dataLama])
        );
        SetCart([]);
        setPesan(`Pesanan ${orderBaru.id} Berhasil dibuat`);
    }

    return(
        <div className="min-h-screen">
            <Siderbar/>
            <main className="p-5 md:p-8">
                <h1 className="text-2xl font-bold"> POS / Pemesanan</h1>
                <p className="mt-1 text-sm text-slate-500">Pilih Menu, tentukan meja, lalu konfirmasi pesanan</p>

                {pesan && (
                    <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                        {pesan}
                    </div>
                )}

                <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
                    <section>
                        <h2 className="mb-3 font-semibold">Daftar Menu</h2>
                        <div className="grid gap-3 sm:grid-cols-2">
                            {menu.filter((item) => item.aktif).map((item) => (
                            <article key={item.id} className="rounded-xl border bg-white p-4">
                            <p className="font-semibold">{item.nama}</p>
                            <p className="text-sm text-slate-500">{item.kategori}</p>
                            <p className="mt-3 font-medium">{rupiah(item.harga)}</p>
                            <p className="mt-1 text-xs text-slate-500">
                            Stok: {item.stokPorsi} porsi
                            </p>

                            <button
                                onClick={() => TambahMenu(item.id)}
                                disabled={item.stokPorsi === 0}
                                className="mt-3 w-full rounded-lg bg-amber-800 px-3 py-2 text-sm text-white disabled:bg-slate-300"
                                >
                                {item.stokPorsi === 0 ? "Stok Habis" : "Tambah"}
                            </button>
                            </article>
                            ))}

                        </div>
                    </section>
                    <aside className="h-fit rounded-xl border bg-white p-4">
                        <h2 className="font-semibold">Keranjang</h2>

                        <label className="mt-4 block text-sm">
                            Meja
                            <select 
                            value={meja}
                            onChange={ (e) => setMeja(e.target.value)}
                            className="mt-1 w-full rounded-lg border p-2">
                                <option >Meja 1</option>
                                <option >Meja 2</option>
                                <option >Meja 3</option>
                            </select>
                        </label>
                        <div className="mt-4 grid gap-">
                            {cart.length === 0 && (
                                <p className="text-sm text-slate-500">Belum ada menu dipilih.</p>
                            )}
                            {cart.map((item) => (
                                <div key={item.menuId} className="border-b pb-3">
                                    <p className="text-sm font-medium">{item.nama}</p>
                                    <p className="text-xs text-slate-500">{rupiah(item.harga)}</p>
                                    <div className="mt-2 flex items-center gap-2">
                                        <button onClick={() => ubahJumlah(item.menuId, item.jumlah -1)}>-</button>
                                        <span className="text-sm">{item.jumlah}</span>
                                        <button onClick={()=> ubahJumlah(item.menuId, item.jumlah + 1)}>+</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <label className="mt-4 block text-sm">
                            metode Pembayaran
                            <select 
                            value={metode}
                            onChange={(e) => setMetode(e.target.value as "Tunai" | "QRIS")} 
                            className="mt-1 w-full rounded-lg border p-2">
                                <option value="Tunai">Tunai</option>
                                <option value="QRIS">QRIS</option>
                            </select>
                        </label>
                        <div className="mt-5 flex justify-between font-bold">
                            <span>Total</span>
                            <span>{rupiah(total)}</span>
                        </div>

                        <button onClick={konfirmasiPesanan}
                        className="mt-4 w-full rounded-lg bg-amber-800 p-3 text-white hover:bg-amber-900">Konfirmasi Pesanan</button>
                    </aside>
                </div>
            </main>
        </div>
    )

}