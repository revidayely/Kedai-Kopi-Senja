
"use client";

import { useCallback, useEffect, useState } from "react";
import Sidebar from "@/app/components/Sidebar";

type Ingredient = {
    id: string;
    name: string;
    unit: string;
    stock: number;
    minimumStock: number;
    costPerUnit: number;
    supplierCode: string | null;
    supplierUpdatedAt: string | null;
    supplierFetchedAt: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIngredient(value: unknown): value is Ingredient {
    if (!isRecord(value)) return false;

    return typeof value.id === "string" &&
        typeof value.name === "string" &&
        typeof value.unit === "string" &&
        typeof value.stock === "number" &&
        typeof value.minimumStock === "number" &&
        typeof value.costPerUnit === "number" &&
        (value.supplierCode === null || typeof value.supplierCode === "string") &&
        (value.supplierUpdatedAt === null || typeof value.supplierUpdatedAt === "string") &&
        (value.supplierFetchedAt === null || typeof value.supplierFetchedAt === "string");
}

const formatRupiah = (value: number) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(value);

function formatTanggalSupplier(value: string | null) {
    if (!value) return "belum pernah disinkronkan";
    return new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeZone: "Asia/Jakarta",
    }).format(new Date(value));
}

// Menentukan status stok bahan
function getStockStatus(ingredient: Ingredient) {
    if (ingredient.stock <= 0) {
        return {
            label: "Stok Habis",
            color: "bg-red-100 text-red-700",
        };
    }

    if (ingredient.stock <= ingredient.minimumStock) {
        return {
            label: "Stok Menipis",
            color: "bg-red-100 text-red-700",
        };
    }

    return {
        label: "Aman",
        color: "bg-green-100 text-green-700",
    };
}

export default function BahanPage() {
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [name, setName] = useState("");
    const [unit, setUnit] = useState("");
    const [stock, setStock] = useState("");
    const [minimumStock, setMinimumStock] = useState("");
    const [costPerUnit, setCostPerUnit] = useState("");

    const [editingId, setEditingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [stockInIngredient, setStockInIngredient] = useState<Ingredient | null>(null);
    const [stockInQuantity, setStockInQuantity] = useState("");
    const [stockInNote, setStockInNote] = useState("");
    const [stockInError, setStockInError] = useState("");
    const [stockInSaving, setStockInSaving] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [syncMessage, setSyncMessage] = useState("");
    const [syncWarning, setSyncWarning] = useState(false);
    const [syncingPrices, setSyncingPrices] = useState(false);

    // Menghitung bahan yang stoknya menipis atau habis
    const totalLowStock = ingredients.filter(
        (ingredient) => ingredient.stock <= ingredient.minimumStock
    ).length;

    const loadIngredients = useCallback(async (): Promise<Ingredient[]> => {
        const response = await fetch("/api/ingredients", { cache: "no-store" });
        const responseText = await response.text();
        let data: unknown;

        try {
            data = responseText ? JSON.parse(responseText) : [];
        } catch {
            throw new Error("Respons API bahan baku bukan JSON yang valid");
        }

        if (!response.ok) {
            const message = isRecord(data) && typeof data.message === "string"
                ? data.message
                : "Gagal mengambil data";
            throw new Error(message);
        }

        if (!Array.isArray(data) || !data.every(isIngredient)) {
            throw new Error("Format data bahan baku tidak valid");
        }

        return data;
    }, []);

    async function fetchIngredients() {
        try {
            setIngredients(await loadIngredients());
            setError("");
            return true;
        } catch (err) {
            setError(err instanceof Error ? err.message : "Terjadi kesalahan");
            return false;
        }
    }

    useEffect(() => {
        let active = true;

        async function loadInitialIngredients() {
            try {
                const data = await loadIngredients();
                if (active) {
                    setIngredients(data);
                    setError("");
                }
            } catch (err) {
                if (active) {
                    setError(err instanceof Error ? err.message : "Terjadi kesalahan");
                }
            }
        }

        void loadInitialIngredients();
        return () => {
            active = false;
        };
    }, [loadIngredients]);

    async function syncSupplierPrices() {
        setSyncingPrices(true);
        setSyncMessage("");
        setError("");

        try {
            const response = await fetch("/api/supplier/sync", { method: "POST" });
            const responseText = await response.text();
            let data: {
                available?: boolean;
                message?: string;
                updated?: number;
                unchanged?: number;
                unmatched?: Array<{ name: string; reason: string }>;
                updatedAt?: string;
            };

            try {
                data = responseText ? JSON.parse(responseText) : {};
            } catch {
                throw new Error("Respons sinkronisasi supplier tidak valid");
            }

            if (!response.ok) {
                throw new Error(data.message || "Gagal menyinkronkan harga supplier");
            }

            const refreshed = await fetchIngredients();
            if (!refreshed) {
                setSyncWarning(true);
                setSyncMessage(
                    data.available
                        ? "Harga supplier berhasil disinkronkan, tetapi daftar bahan gagal dimuat ulang. Muat ulang halaman untuk melihat harga terbaru."
                        : "Daftar bahan gagal dimuat ulang. Harga terakhir tersimpan tetap digunakan."
                );
                return;
            }

            setSyncWarning(!data.available || Boolean(data.unmatched?.length));

            if (!data.available) {
                setSyncMessage(data.message || "Layanan supplier tidak tersedia. Harga tersimpan tetap digunakan.");
                return;
            }

            const unmatchedSummary = data.unmatched?.length
                ? ` ${data.unmatched.length} bahan belum cocok dengan data lokal: ${data.unmatched
                    .map((item) => `${item.name} (${item.reason})`)
                    .join("; ")}.`
                : "";
            setSyncMessage(
                `Sinkronisasi selesai. ${data.updated ?? 0} harga diperbarui, ${data.unchanged ?? 0} tidak berubah. Harga API diperbarui ${data.updatedAt ? formatTanggalSupplier(data.updatedAt) : "tanpa tanggal"}.${unmatchedSummary}`
            );
        } catch (syncError) {
            setSyncWarning(true);
            setSyncMessage(
                syncError instanceof Error
                    ? `${syncError.message}. Harga terakhir yang tersimpan tetap digunakan.`
                    : "Layanan supplier tidak tersedia. Harga terakhir yang tersimpan tetap digunakan."
            );
        } finally {
            setSyncingPrices(false);
        }
    }

    // Mengosongkan form
    function resetForm() {
        setName("");
        setUnit("");
        setStock("");
        setMinimumStock("");
        setCostPerUnit("");
        setEditingId(null);
    }

    // Menambahkan dan mengubah bahan baku
    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        setLoading(true);
        setError("");
        setMessage("");

        try {
            const body = {
                name,
                unit,
                ...(!editingId ? { stock: Number(stock) } : {}),
                minimumStock: Number(minimumStock),
                costPerUnit: Number(costPerUnit),
            };

            const response = await fetch(
                editingId
                    ? `/api/ingredients/${editingId}`
                    : "/api/ingredients",
                {
                    method: editingId ? "PUT" : "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(body),
                }
            );

            const responseText = await response.text();

let data;

try {
    data = responseText ? JSON.parse(responseText) : {};
} catch {
    throw new Error(
        `Respons server bukan JSON yang valid. Status: ${response.status}`
    );
}

if (!response.ok) {
    throw new Error(
        data.message || `Gagal menyimpan bahan. Status: ${response.status}`
    );
}

            // Ambil kembali data terbaru dari database
            await fetchIngredients();

            setMessage(
                editingId
                    ? "Bahan baku berhasil diperbarui"
                    : "Bahan baku berhasil ditambahkan"
            );

            resetForm();
        } catch (err) {
            setError(
                err instanceof Error ? err.message : "Terjadi kesalahan"
            );
        } finally {
            setLoading(false);
        }
    }

    async function handleStockInSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!stockInIngredient) return;

        setStockInSaving(true);
        setStockInError("");
        setMessage("");
        setError("");

        try {
            const response = await fetch(`/api/ingredients/${stockInIngredient.id}/stock`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    quantity: Number(stockInQuantity),
                    note: stockInNote,
                }),
            });
            const responseText = await response.text();
            let data: unknown;

            try {
                data = responseText ? JSON.parse(responseText) : {};
            } catch {
                throw new Error("Respons server bukan JSON yang valid");
            }

            if (!response.ok) {
                const errorMessage = isRecord(data) && typeof data.message === "string"
                    ? data.message
                    : "Gagal mencatat stok masuk";
                throw new Error(errorMessage);
            }

            const refreshed = await fetchIngredients();
            setMessage(
                refreshed
                    ? `Stok masuk ${stockInIngredient.name} berhasil dicatat.`
                    : `Stok masuk ${stockInIngredient.name} berhasil dicatat, tetapi daftar bahan gagal dimuat ulang.`
            );
            setStockInIngredient(null);
            setStockInQuantity("");
            setStockInNote("");
        } catch (stockError) {
            setStockInError(
                stockError instanceof Error ? stockError.message : "Gagal mencatat stok masuk"
            );
        } finally {
            setStockInSaving(false);
        }
    }

    // Mengisi form ketika tombol edit ditekan
    function handleEdit(ingredient: Ingredient) {
        setEditingId(ingredient.id);
        setName(ingredient.name);
        setUnit(ingredient.unit);
        setStock(String(ingredient.stock));
        setMinimumStock(String(ingredient.minimumStock));
        setCostPerUnit(String(ingredient.costPerUnit));

        setMessage("");
        setError("");

        window.scrollTo({
            top: 0,
            behavior: "smooth",
        });
    }

    return (
        <div className="min-h-screen bg-[#f5f6fa] lg:flex">
            <Sidebar role="manager" activePath="/manajer/bahan" />

            <main className="min-w-0 flex-1 p-5 sm:p-8">
                <div className="mx-auto max-w-[1500px]">

                    {/* Header */}
                    <div className="mb-8">
                        <p className="text-sm font-medium text-amber-700">
                            Manajemen / Bahan baku
                        </p>

                        <h1 className="mt-2 text-2xl font-bold text-slate-900">
                            Manajemen Bahan Baku
                        </h1>

                        <p className="mt-2 text-sm text-gray-500">
                            Kelola data bahan baku dan pantau persediaan CafeSenja.
                        </p>
                    </div>

                    {/* Form */}
                    <section className="mb-8 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
                        <h2 className="mb-5 text-lg font-semibold text-gray-900">
                            {editingId ? "Edit Bahan Baku" : "Tambah Bahan Baku"}
                        </h2>

                        <form onSubmit={handleSubmit}>
                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                                {/* Nama Bahan */}
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-gray-700">
                                        Nama Bahan
                                    </label>

                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Contoh: Biji Kopi Arabika"
                                        maxLength={150}
                                        required
                                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-orange-500"
                                    />
                                </div>

                                {/* Satuan */}
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-gray-700">
                                        Satuan
                                    </label>

                                    <select
                                        value={unit}
                                        onChange={(e) => setUnit(e.target.value)}
                                        required
                                        className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm outline-none focus:border-orange-500"
                                    >
                                        <option value="">Pilih satuan</option>
                                        <option value="g">Gram (g)</option>
                                        <option value="ml">Mililiter (ml)</option>
                                        <option value="pcs">Pcs</option>
                                    </select>
                                </div>

                                {/* Stok Awal / Stok Saat Ini */}
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-gray-700">
                                        {editingId ? "Stok Saat Ini" : "Stok Awal"}
                                    </label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        value={stock}
                                        onChange={(e) => setStock(e.target.value)}
                                        placeholder="Contoh: 5000"
                                        required={!editingId}
                                        disabled={Boolean(editingId)}
                                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-orange-500"
                                    />

                                    {editingId && (
                                        <p className="mt-1 text-xs text-gray-500">
                                            Gunakan tombol Stok Masuk pada tabel agar penambahan stok tercatat sebagai transaksi.
                                        </p>
                                    )}
                                </div>

                                {/* Stok Minimum */}
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-gray-700">
                                        Stok Minimum
                                    </label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.001"
                                        value={minimumStock}
                                        onChange={(e) => setMinimumStock(e.target.value)}
                                        placeholder="Contoh: 1000"
                                        required
                                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-orange-500"
                                    />
                                </div>

                                {/* Harga Modal */}
                                <div>
                                    <label className="mb-2 block text-sm font-medium text-gray-700">
                                        Harga Modal per Satuan
                                    </label>

                                    <input
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={costPerUnit}
                                        onChange={(e) => setCostPerUnit(e.target.value)}
                                        placeholder="Contoh: 150"
                                        required
                                        className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm outline-none focus:border-orange-500"
                                    />
                                </div>
                            </div>

                            {/* Tombol */}
                            <div className="mt-6 flex flex-wrap gap-3">
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="rounded-lg bg-orange-600 px-6 py-3 text-sm font-medium text-white hover:bg-orange-700 disabled:opacity-50"
                                >
                                    {loading
                                        ? "Menyimpan..."
                                        : editingId
                                        ? "Simpan Perubahan"
                                        : "Tambah Bahan"}
                                </button>

                                {editingId && (
                                    <button
                                        type="button"
                                        onClick={resetForm}
                                        className="rounded-lg border border-gray-300 px-6 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                                    >
                                        Batal
                                    </button>
                                )}
                            </div>
                        </form>

                        {message && (
                            <p className="mt-4 text-sm text-green-600">
                                {message}
                            </p>
                        )}

                        {error && (
                            <p className="mt-4 text-sm text-red-600">
                                {error}
                            </p>
                        )}
                    </section>

                    {/* Peringatan Stok */}
                    {totalLowStock > 0 && (
                        <div className="mb-5 rounded-lg border border-red-200 bg-red-50 p-4">
                            <div className="flex items-center gap-2">
                                <span className="text-red-600">⚠️</span>

                                <p className="font-semibold text-red-700">
                                    Peringatan Stok Bahan Baku
                                </p>
                            </div>

                            <p className="mt-1 text-sm text-red-600">
                                Ada {totalLowStock} bahan baku yang stoknya
                                menipis atau habis. Segera lakukan pengisian stok.
                            </p>
                        </div>
                    )}

                    {/* Tabel Bahan Baku */}
                    <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div>
                                    <h2 className="font-bold text-slate-900">Daftar Bahan Baku</h2>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Total {ingredients.length} jenis bahan baku
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={syncSupplierPrices}
                                    disabled={syncingPrices}
                                    className="rounded-lg bg-[#172235] px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                    {syncingPrices ? "Menyinkronkan..." : "Sinkronkan Harga Supplier"}
                                </button>
                            </div>

                            {syncMessage && (
                                <p
                                    role="status"
                                    className={`mt-3 rounded-lg px-3 py-2 text-sm ${
                                        syncWarning
                                            ? "border border-amber-200 bg-amber-50 text-amber-800"
                                            : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                                    }`}
                                >
                                    {syncMessage}
                                    {syncWarning && (
                                        <span className="block mt-1 text-xs">
                                            Harga terakhir tersimpan per bahan ditampilkan di kolom sumber harga.
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[850px] text-left text-sm">
                                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    <tr>
                                        <th className="whitespace-nowrap px-5 py-3">No.</th>
                                        <th className="px-5 py-3">Nama Bahan</th>
                                        <th className="px-5 py-3">Stok</th>
                                        <th className="px-5 py-3">Stok Minimum</th>
                                        <th className="whitespace-nowrap px-5 py-3 text-right">Harga Modal</th>
                                        <th className="px-5 py-3">Sumber Harga</th>
                                        <th className="px-5 py-3">Status</th>
                                        <th className="px-5 py-3">Aksi</th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100">
                                    {ingredients.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={8}
                                                className="px-5 py-10 text-center text-slate-500"
                                            >
                                                Belum ada data bahan baku.
                                            </td>
                                        </tr>
                                    ) : (
                                        ingredients.map((ingredient, index) => {
                                            const status = getStockStatus(ingredient);

                                            return (
                                                <tr
                                                    key={ingredient.id}
                                                    className="transition-colors hover:bg-slate-50/80"
                                                >
                                                    <td className="px-5 py-4 text-slate-500">
                                                        {index + 1}
                                                    </td>

                                                    <td className="px-5 py-4 font-semibold text-slate-800">
                                                        {ingredient.name}
                                                    </td>

                                                    <td
                                                        className={`px-5 py-4 font-medium ${
                                                            ingredient.stock <= ingredient.minimumStock
                                                                ? "text-rose-600"
                                                                : "text-slate-700"
                                                        }`}
                                                    >
                                                        {ingredient.stock} {ingredient.unit}
                                                    </td>

                                                    <td className="px-5 py-4 text-slate-600">
                                                        {ingredient.minimumStock} {ingredient.unit}
                                                    </td>

                                                    <td className="whitespace-nowrap px-5 py-4 text-right text-slate-700">
                                                        {formatRupiah(ingredient.costPerUnit)}
                                                    </td>

                                                    <td className="px-5 py-4 text-xs text-slate-600">
                                                        {ingredient.supplierCode ? (
                                                            <>
                                                                <span className="font-medium text-slate-700">
                                                                    API {ingredient.supplierCode}
                                                                </span>
                                                                <span className="mt-1 block">
                                                                    Diperbarui {formatTanggalSupplier(
                                                                        ingredient.supplierUpdatedAt ?? ingredient.supplierFetchedAt
                                                                    )}
                                                                </span>
                                                            </>
                                                        ) : (
                                                            <span>Harga lokal</span>
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <span
                                                            className={`rounded-full px-3 py-1 text-xs font-medium ${status.color}`}
                                                        >
                                                            {status.label}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4">
                                                        <div className="flex flex-wrap gap-2">
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    setStockInIngredient(ingredient);
                                                                    setStockInQuantity("");
                                                                    setStockInNote("");
                                                                    setStockInError("");
                                                                }}
                                                                className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                                                            >
                                                                Stok Masuk
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEdit(ingredient)}
                                                                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                                            >
                                                                Edit
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </div>
            </main>

            {stockInIngredient && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <section
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="stock-in-title"
                        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                    >
                        <h2 id="stock-in-title" className="text-lg font-bold text-slate-900">
                            Catat Stok Masuk
                        </h2>
                        <p className="mt-1 text-sm text-slate-500">
                            {stockInIngredient.name} · Stok saat ini {stockInIngredient.stock} {stockInIngredient.unit}
                        </p>

                        <form onSubmit={handleStockInSubmit} className="mt-5 space-y-4">
                            <label className="block text-sm font-medium text-slate-700">
                                Jumlah masuk ({stockInIngredient.unit})
                                <input
                                    type="number"
                                    min="0.001"
                                    max="999999999.999"
                                    step="0.001"
                                    required
                                    autoFocus
                                    value={stockInQuantity}
                                    onChange={(event) => setStockInQuantity(event.target.value)}
                                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                                />
                            </label>
                            <label className="block text-sm font-medium text-slate-700">
                                Keterangan (opsional)
                                <input
                                    type="text"
                                    maxLength={255}
                                    value={stockInNote}
                                    onChange={(event) => setStockInNote(event.target.value)}
                                    placeholder="Contoh: Pembelian dari supplier"
                                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2.5"
                                />
                            </label>

                            {stockInError && (
                                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                                    {stockInError}
                                </p>
                            )}

                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    disabled={stockInSaving}
                                    onClick={() => setStockInIngredient(null)}
                                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 disabled:opacity-50"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={stockInSaving}
                                    className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                                >
                                    {stockInSaving ? "Menyimpan..." : "Simpan Stok Masuk"}
                                </button>
                            </div>
                        </form>
                    </section>
                </div>
            )}
        </div>
    );
}
