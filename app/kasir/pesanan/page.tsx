"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/app/components/Sidebar";
import { rupiah } from "@/app/lib/format";
import { Order } from "@/app/types";

export default function DaftarPesananPage() {
    const [orders, setOrders] = useState<Order[]>([]);

    useEffect(() => {
        const data = JSON.parse(
            localStorage.getItem("Kedai Kopi Senja-orders") || "[]"
        ) as Order[];
        setOrders(data);
    }, [])
    return (
        <div className="min-h-screen md:flex">
            <Sidebar />
            <main className="mt-6 overflow-x-auto rounded-xl border bg-white">
                <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50">
                        <tr>
                            <th className="p-3">Nomor</th>
                            <th className="p-3">Meja</th>
                            <th className="p-3">Total</th>
                            <th className="p-3">Pembayaran</th>
                            <th className="p-3">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        {orders.map((order) => (
                            <tr key={order.id} className="border-t">
                                <td className="p-3">{order.id}</td>
                                <td className="p-3">{order.meja}</td>
                                <td className="p-3">{rupiah(order.total)}</td>
                                <td className="p-3">{order.metodePembayaran}</td>
                                <td className="p-3">{order.status}</td>
                            </tr>
                        ))}
                        {orders.length === 0 && (
                            <tr>
                                <td colSpan={5} className="p-6 text-center text-slate-500">
                                    Belum Ada Pesanan
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </main>
        </div>
    )
}

