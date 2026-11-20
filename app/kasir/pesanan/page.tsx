"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/app/components/Sidebar";
import OrderReceipt from "@/app/components/OrderReceipt";
import { rupiah } from "@/app/lib/format";
type ApiOrder = {
    id: string;
    tableNumber: string;
    subtotal: number;
    serviceCharge: number;
    taxAmount: number;
    total: number;
    paymentMethod: "cash" | "qris" | "card";
    status: "baru" | "diproses" | "selesai" | "dibatalkan";
    createdAt: string;
    cashier: { id: string; name: string };
    items: Array<{
        id: string;
        menuName: string;
        quantity: number;
        unitPrice: number;
        subtotal: number;
    }>;
};

function formatNomorPesanan(id: string) {
    return `CS-${id.padStart(6, "0")}`;
}

export default function DaftarPesananPage() {
    const [orders, setOrders] = useState<ApiOrder[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [updatingId, setUpdatingId] = useState("");
    const [detailOrder, setDetailOrder] = useState<ApiOrder | null>(null);

    useEffect(() => {
        async function loadInitialOrders() {
            try {
                const response = await fetch("/api/orders");
                const data = await response.json();
                if (!response.ok) throw new Error(data.message || "Gagal mengambil pesanan");
                setOrders(data);
                setLoading(false);
            } catch (err) {
                setError(err instanceof Error ? err.message : "Gagal mengambil pesanan");
                setLoading(false);
            }
        }

        void loadInitialOrders();
    }, []);

    async function ubahStatus(orderId: string, status: "diproses" | "selesai" | "dibatalkan") {
        try {
            setUpdatingId(orderId);
            setError("");
            setSuccess("");

            const response = await fetch(`/api/orders/${orderId}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status }),
            });
            const data = await response.json();
            if (!response.ok) throw new Error(data.message || "Gagal mengubah status pesanan");

            setOrders((currentOrders) =>
                currentOrders.map((order) =>
                    order.id === orderId ? { ...order, status: data.data.status } : order
                )
            );
            setDetailOrder((current) =>
                current?.id === orderId ? { ...current, status: data.data.status } : current
            );
            setSuccess(data.message);
        } catch (err) {
            setError(err instanceof Error ? err.message : "Gagal mengubah status pesanan");
        } finally {
            setUpdatingId("");
        }
    }

    const totalHariIni = orders.reduce((total, order) => total + order.total, 0);

    return (
        <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
            <Sidebar role="cashier" activePath="/kasir/pesanan" />
            <main className="min-w-0 flex-1">
                <header className="border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
                    <p className="text-xs font-medium text-amber-700">Kasir / Aktivitas</p>
                    <h1 className="mt-1 text-lg font-bold text-slate-900">Daftar Pesanan</h1>
                </header>
                <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
                    <section>
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900">Pesanan Hari Ini</h2>
                        <p className="mt-1 text-sm text-slate-500">Pantau transaksi yang dibuat dari perangkat kasir ini.</p>
                    </section>

                    <section aria-label="Ringkasan pesanan" className="grid gap-4 sm:grid-cols-2">
                        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-sm font-medium text-slate-500">Jumlah pesanan</p>
                            <p className="mt-3 text-2xl font-bold text-slate-900">{orders.length}</p>
                            <p className="mt-2 text-xs text-slate-400">Pesanan tersimpan dalam database</p>
                        </article>
                        <article className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                            <p className="text-sm font-medium text-slate-500">Total transaksi</p>
                            <p className="mt-3 text-2xl font-bold text-slate-900">{rupiah(totalHariIni)}</p>
                            <p className="mt-2 text-xs text-slate-400">Akumulasi nilai pesanan tersimpan</p>
                        </article>
                    </section>

                    {success && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                            {success}
                        </div>
                    )}

                    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
                            <h2 className="font-bold text-slate-900">Riwayat transaksi</h2>
                            <p className="mt-1 text-sm text-slate-500">Daftar pesanan yang telah dibuat melalui POS.</p>
                        </div>
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="px-5 py-3 sm:px-6">Nomor Pesanan</th>
                                        <th className="px-5 py-3">Waktu</th>
                                        <th className="px-5 py-3">Meja</th>
                                        <th className="px-5 py-3 text-right">Total</th>
                                        <th className="px-5 py-3">Pembayaran</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3 sm:px-6">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {error && (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-8 text-center text-sm text-rose-600 sm:px-6">{error}</td>
                                        </tr>
                                    )}
                                    {orders.map((order) => (
                                        <tr key={order.id} className="transition-colors hover:bg-slate-50/80">
                                            <td className="whitespace-nowrap px-5 py-4 font-semibold text-slate-800 sm:px-6">{formatNomorPesanan(order.id)}</td>
                                            <td className="whitespace-nowrap px-5 py-4 text-slate-600">
                                                {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.createdAt))}
                                            </td>
                                            <td className="px-5 py-4 text-slate-600">Meja {order.tableNumber}</td>
                                            <td className="whitespace-nowrap px-5 py-4 text-right font-semibold text-slate-800">{rupiah(order.total)}</td>
                                            <td className="px-5 py-4 text-slate-600">{order.paymentMethod === "qris" ? "QRIS" : "Tunai"}</td>
                                            <td className="px-5 py-4 sm:px-6">
                                                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                                    order.status === "selesai"
                                                        ? "bg-emerald-50 text-emerald-700"
                                                        : order.status === "dibatalkan"
                                                            ? "bg-rose-50 text-rose-700"
                                                            : "bg-amber-50 text-amber-700"
                                                }`}>
                                                    {{
                                                        baru: "Baru",
                                                        diproses: "Diproses",
                                                        selesai: "Selesai",
                                                        dibatalkan: "Dibatalkan",
                                                    }[order.status]}
                                                </span>
                                            </td>
                                            <td className="px-5 py-4 sm:px-6">
                                                <div className="flex flex-wrap gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetailOrder(order)}
                                                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                                    >
                                                        Detail / Struk
                                                    </button>
                                                    {order.status === "baru" && (
                                                        <>
                                                            <button
                                                                type="button"
                                                                disabled={updatingId === order.id}
                                                                onClick={() => ubahStatus(order.id, "diproses")}
                                                                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                                                            >
                                                                Proses
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={updatingId === order.id}
                                                                onClick={() => ubahStatus(order.id, "dibatalkan")}
                                                                className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                                            >
                                                                Batalkan
                                                            </button>
                                                        </>
                                                    )}
                                                    {order.status === "diproses" && (
                                                        <button
                                                            type="button"
                                                            disabled={updatingId === order.id}
                                                            onClick={() => ubahStatus(order.id, "selesai")}
                                                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                                                        >
                                                            Selesaikan
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {!loading && !error && orders.length === 0 && (
                                        <tr>
                                            <td colSpan={7} className="px-5 py-12 text-center sm:px-6">
                                                <p className="font-semibold text-slate-700">Belum ada pesanan</p>
                                                <p className="mt-1 text-sm text-slate-500">Pesanan yang dibuat akan muncul di sini.</p>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </main>

            {detailOrder && (
                <OrderReceipt
                    order={{
                        id: detailOrder.id,
                        tableNumber: detailOrder.tableNumber,
                        subtotal: detailOrder.subtotal,
                        serviceCharge: detailOrder.serviceCharge,
                        taxAmount: detailOrder.taxAmount,
                        total: detailOrder.total,
                        paymentMethod: detailOrder.paymentMethod,
                        status: detailOrder.status,
                        createdAt: detailOrder.createdAt,
                        cashierName: detailOrder.cashier.name,
                        items: detailOrder.items,
                    }}
                    onClose={() => setDetailOrder(null)}
                    actions={
                        <>
                            {detailOrder.status === "baru" && (
                                <>
                                    <button
                                        type="button"
                                        disabled={updatingId === detailOrder.id}
                                        onClick={() => ubahStatus(detailOrder.id, "diproses")}
                                        className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                    >
                                        Proses
                                    </button>
                                    <button
                                        type="button"
                                        disabled={updatingId === detailOrder.id}
                                        onClick={() => ubahStatus(detailOrder.id, "dibatalkan")}
                                        className="rounded-xl bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                    >
                                        Batalkan
                                    </button>
                                </>
                            )}
                            {detailOrder.status === "diproses" && (
                                <button
                                    type="button"
                                    disabled={updatingId === detailOrder.id}
                                    onClick={() => ubahStatus(detailOrder.id, "selesai")}
                                    className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    Selesaikan
                                </button>
                            )}
                        </>
                    }
                />
            )}
        </div>
    );
}
