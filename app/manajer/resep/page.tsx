
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Sidebar from "@/app/components/Sidebar";

type Menu = {
    id: string;
    name: string;
    price: number;
    isActive: boolean;
};

type Ingredient = {
    id: string;
    name: string;
    unit: string;
    stock: number;
    minimumStock: number;
    costPerUnit: number;
};

type Recipe = {
    id: string;
    menuId: string;
    ingredientId: string;
    quantity: number;
    menu: {
        id: string;
        name: string;
    };
    ingredient: {
        id: string;
        name: string;
        unit: string;
    };
};

export default function ResepPage() {
    const [menus, setMenus] = useState<Menu[]>([]);
    const [ingredients, setIngredients] = useState<Ingredient[]>([]);
    const [recipes, setRecipes] = useState<Recipe[]>([]);

    const [menuId, setMenuId] = useState("");
    const [ingredientId, setIngredientId] = useState("");
    const [quantity, setQuantity] = useState("");

    const [editingId, setEditingId] = useState<string | null>(null);
    const [editQuantity, setEditQuantity] = useState("");

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    async function loadData() {
        setLoading(true);
        setError("");

        try {
            const [menuResponse, ingredientResponse, recipeResponse] =
    await Promise.all([
        fetch("/api/menus"),
        fetch("/api/ingredients"),
        fetch("/api/recipes"),
    ]);

            if (
                !menuResponse.ok ||
                !ingredientResponse.ok ||
                !recipeResponse.ok
            ) {
                throw new Error("Gagal mengambil data. Periksa API Menu, Bahan, dan Resep.");
            }

            const [menuData, ingredientData, recipeData] =
                await Promise.all([
                    menuResponse.json(),
                    ingredientResponse.json(),
                    recipeResponse.json(),
                ]);

            setMenus(menuData);
            setIngredients(ingredientData);
            setRecipes(recipeData);
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Terjadi kesalahan saat mengambil data"
            );
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadData();
    }, []);

    async function handleAddRecipe(
        event: FormEvent<HTMLFormElement>

    ) {
        event.preventDefault();

        setError("");
        setSuccess("");

        const amount = Number(quantity);

        if (!menuId || !ingredientId || !Number.isFinite(amount) || amount <= 0) {
            setError("Pilih menu, bahan baku, dan masukkan takaran yang valid.");
            return;
        }

        setSaving(true);

        try {
            const response = await fetch("/api/recipes", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    menuId,
                    ingredientId,
                    quantity: amount,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Gagal menambahkan resep");
            }

            setQuantity("");
            setIngredientId("");
            setSuccess("Bahan berhasil ditambahkan ke resep.");

            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Terjadi kesalahan"
            );
        } finally {
            setSaving(false);
        }
    }

    function startEdit(recipe: Recipe) {
        setEditingId(recipe.id);
        setEditQuantity(String(recipe.quantity));
        setError("");
        setSuccess("");
    }

    async function handleUpdateRecipe(id: string) {
        const amount = Number(editQuantity);

        if (!Number.isFinite(amount) || amount <= 0) {
            setError("Takaran harus lebih dari 0.");
            return;
        }

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch(`/api/recipes/${id}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    quantity: amount,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Gagal mengubah resep");
            }

            setEditingId(null);
            setEditQuantity("");
            setSuccess("Takaran resep berhasil diperbarui.");

            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Terjadi kesalahan"
            );
        } finally {
            setSaving(false);
        }
    }

    async function handleDeleteRecipe(id: string) {
        const confirmed = window.confirm(
            "Yakin ingin menghapus bahan ini dari resep?"
        );

        if (!confirmed) return;

        setSaving(true);
        setError("");
        setSuccess("");

        try {
            const response = await fetch(`/api/recipes/${id}`, {
                method: "DELETE",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Gagal menghapus resep");
            }

            setSuccess("Bahan berhasil dihapus dari resep.");

            await loadData();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Terjadi kesalahan"
            );
        } finally {
            setSaving(false);
        }
    }

    const selectedIngredient = ingredients.find(
        (item) => item.id === ingredientId
    );

    const groupedRecipes = menus.map((menu) => ({
        ...menu,
        recipes: recipes.filter(
            (recipe) => recipe.menuId === menu.id
        ),
    }));

    return (
        <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
            <Sidebar role="manager" activePath="/manajer/resep" />
            <main className="min-w-0 flex-1 p-5 sm:p-8">
            <div className="mx-auto max-w-[1500px] space-y-6">
                <div>
                    <p className="text-sm font-medium text-amber-700">Manajemen / Resep</p>
                    <h1 className="mt-2 text-2xl font-bold text-slate-900">
                        Manajemen Resep
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Atur komposisi bahan baku untuk setiap menu CafeSenja.
                    </p>
                </div>

                {error && (
                    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </div>
                )}

                {success && (
                    <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                        {success}
                    </div>
                )}

                <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <h2 className="mb-4 text-lg font-semibold">
                        Tambah Bahan ke Resep
                    </h2>

                    <form onSubmit={handleAddRecipe} className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-3">
                            <div>
                                <label className="mb-2 block text-sm font-medium">
                                    Pilih Menu
                                </label>
                                <select
                                    value={menuId}
                                    onChange={(e) => setMenuId(e.target.value)}
                                    required
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                >
                                    <option value="">Pilih menu</option>
                                    {menus
                                        .filter((menu) => menu.isActive)
                                        .map((menu) => (
                                            <option key={menu.id} value={menu.id}>
                                                {menu.name}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium">
                                    Pilih Bahan Baku
                                </label>
                                <select
                                    value={ingredientId}
                                    onChange={(e) => setIngredientId(e.target.value)}
                                    required
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                >
                                    <option value="">Pilih bahan</option>
                                    {ingredients.map((ingredient) => (
                                        <option
                                            key={ingredient.id}
                                            value={ingredient.id}
                                        >
                                        {ingredient.name} - Stok:{" "}
                                        {ingredient.stock.toLocaleString("id-ID")}{" "}
                                        {ingredient.unit}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-sm font-medium">
                                    Takaran per Porsi
                                </label>
                                <div className="flex">
                                    <input
                                        type="number"
                                        min="0.001"
                                        step="0.001"
                                        value={quantity}
                                        onChange={(e) => setQuantity(e.target.value)}
                                        placeholder="Contoh: 0.150"
                                        required
                                        className="min-w-0 flex-1 rounded-l-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500"
                                    />
                                    <span className="flex items-center rounded-r-lg border border-l-0 border-gray-300 bg-gray-100 px-3 text-sm text-gray-600">
                                        {selectedIngredient?.unit || "Satuan"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={saving || loading}
                            className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {saving ? "Menyimpan..." : "+ Tambahkan Resep"}
                        </button>
                    </form>
                </section>

                <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold">
                                Daftar Resep Menu
                            </h2>
                            <p className="text-sm text-gray-500">
                                Komposisi bahan baku untuk setiap menu.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={loadData}
                            disabled={loading}
                            className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
                        >
                            {loading ? "Memuat..." : "Muat Ulang"}
                        </button>
                    </div>

                    {loading ? (
                        <p className="py-8 text-center text-sm text-gray-500">
                            Memuat data resep...
                        </p>
                    ) : menus.length === 0 ? (
                        <p className="py-8 text-center text-sm text-gray-500">
                            Belum ada data menu.
                        </p>
                    ) : (
                        <div className="space-y-5">
                            {groupedRecipes.map((menu) => (
                                <div
                                    key={menu.id}
                                    className="overflow-hidden rounded-lg border border-gray-200"
                                >
                                    <div className="flex items-center justify-between bg-gray-50 px-4 py-3">
                                        <div>
                                            <h3 className="font-semibold">
                                                {menu.name}
                                            </h3>
                                            <p className="text-xs text-gray-500">
                                                {menu.recipes.length} bahan resep
                                            </p>
                                        </div>
                                        <span className="text-sm font-medium text-gray-600">
                                            Rp {menu.price.toLocaleString("id-ID")}
                                        </span>
                                    </div>

                                    {menu.recipes.length === 0 ? (
                                        <p className="px-4 py-4 text-sm text-gray-500">
                                            Belum ada resep untuk menu ini.
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto">
                                            <table className="w-full min-w-[550px] text-left text-sm">
                                                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                                    <tr>
                                                        <th className="px-4 py-3">
                                                            Bahan Baku
                                                        </th>
                                                        <th className="px-4 py-3">
                                                            Takaran
                                                        </th>
                                                        <th className="px-4 py-3 text-right">
                                                            Aksi
                                                        </th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {menu.recipes.map((recipe) => (
                                                        <tr key={recipe.id} className="transition-colors hover:bg-slate-50/80">
                                                            <td className="px-4 py-3 font-medium text-slate-800">
                                                                {recipe.ingredient.name}
                                                            </td>

                                                            <td className="px-4 py-3 text-slate-600">
                                                                {editingId === recipe.id ? (
                                                                    <div className="flex max-w-48 items-center gap-2">
                                                                        <input
                                                                            type="number"
                                                                            min="0.001"
                                                                            step="0.001"
                                                                            value={editQuantity}
                                                                            onChange={(e) =>
                                                                                setEditQuantity(e.target.value)
                                                                            }
                                                                            className="w-24 rounded-md border border-gray-300 px-2 py-1.5 outline-none focus:border-blue-500"
                                                                        />
                                                                        <span className="text-slate-500">
                                                                            {recipe.ingredient.unit}
                                                                        </span>
                                                                    </div>
                                                                ) : (
                                                                    <span>
                                                                        {recipe.quantity.toLocaleString("id-ID", {
                                                                            maximumFractionDigits: 3,
                                                                        })}{" "}
                                                                        {recipe.ingredient.unit}
                                                                    </span>
                                                                )}
                                                            </td>

                                                            <td className="px-4 py-3">
                                                                <div className="flex justify-end gap-2">
                                                                    {editingId === recipe.id ? (
                                                                        <>
                                                                            <button
                                                                                type="button"
                                                                                disabled={saving}
                                                                                onClick={() =>
                                                                                    handleUpdateRecipe(recipe.id)
                                                                                }
                                                                                className="rounded-md bg-green-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-green-700 disabled:opacity-50"
                                                                            >
                                                                                Simpan
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setEditingId(null)}
                                                                                className="rounded-md border border-gray-300 px-3 py-1.5 text-xs hover:bg-gray-50"
                                                                            >
                                                                                Batal
                                                                            </button>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <button
                                                                                type="button"
                                                                                disabled={saving}
                                                                                onClick={() => startEdit(recipe)}
                                                                                className="rounded-md border border-blue-200 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
                                                                            >
                                                                                Edit
                                                                            </button>
                                                                            <button
                                                                                type="button"
                                                                                disabled={saving}
                                                                                onClick={() =>
                                                                                    handleDeleteRecipe(recipe.id)
                                                                                }
                                                                                className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                                                                            >
                                                                                Hapus
                                                                            </button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
            </main>
        </div>
    );
}
