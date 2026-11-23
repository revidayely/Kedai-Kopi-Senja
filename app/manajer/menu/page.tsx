"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/app/components/Sidebar";
import { getMenuAvailabilityStatus } from "@/app/lib/menu-availability";

type category = {
    id:string;
    name: string;
};

type Menu = {
    id: string;
    name: string;
    categoryId: string;
    price: number | string;
    isActive: boolean;
    availableQuantity: number;
    hpp: number | null;
    grossProfit: number | null;
    marginPercent: number | null;
    hasValidRecipe: boolean;
};

export default function MenuPage() {
    const [menus, setMenus] = useState<Menu[]>([]);
    const [categories, setCategories] = useState<category[]>([]);

    const [name, setName] = useState("");
    const [categoryId, setCategoryId] = useState("")
    const [price, setPrice] = useState("");
    const [isActive, setIsActive] = useState(true);

    const [editingId, setEditingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    async function fetchData() {
        const [menuResponse, categoryResponse] = await Promise.all([
            fetch("/api/menus"),
            fetch("/api/categories"),
        ]);
        const menuData: Menu[] = await menuResponse.json();
        const categoryData: category[] = await categoryResponse.json();

        if (!menuResponse.ok) {
            throw new Error("Gagal mengambil menu");
        }
        if (!categoryResponse.ok) {
            throw new Error("Gagal mengambil kategori");
        }

        return { menus: menuData, categories: categoryData };
    }

    async function loadData() {
        try {
            setLoading(true);
            const data = await fetchData();
            setMenus(data.menus);
            setCategories(data.categories);
        } catch (error) {
            setMessage(error instanceof Error ? error.message : "Terjadi kesalahan");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        let active = true;

        async function loadInitialData() {
            try {
                const data = await fetchData();
                if (active) {
                    setMenus(data.menus);
                    setCategories(data.categories);
                }
            } catch (error) {
                if (active) {
                    setMessage(error instanceof Error ? error.message : "Terjadi kesalahan");
                }
            } finally {
                if (active) setLoading(false);
            }
        }

        void loadInitialData();
        return () => {
            active = false;
        };
    }, []);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();

        if(!name.trim() ||  !categoryId || !price || Number(price) <= 0) {
            setMessage("Lengkapi Nama, Kategori, Dan Harga Dengan Benar.")
            return;
        }
        try {
            setSaving(true)
            setMessage("")

            const url = editingId
            ?`/api/menus/${editingId}`
            : "/api/menus";

            const response = await fetch(url, {
                method: editingId ? "PUT" : "POST",
                headers: {
                    "content-Type" : "application/json",
                },
                body:JSON.stringify({
                     name: name.trim(),
                    categoryId,
                    price: Number(price),
                    isActive,
                }),
            });

            const data = await response.json();

            if(!response.ok) {
                throw new Error(data.message || "Data Menyimpan Menu");
            }

            setMessage(
                editingId
                ? "menu Berhasil diperbarui"
                : "Menu berhasil ditambahkan"
            );

            resetForm();
            await loadData();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Terjadi Kesalahan"
            );
        } finally {
            setSaving(false)
        }
    }

    function handleEdit(menu: Menu) {
        setEditingId(menu.id)
        setName(menu.name);
        setCategoryId(menu.categoryId);
        setPrice(String(menu.price));
        setIsActive(menu.isActive);
        setMessage("")
    }

    async function handleDelete(id: string) {
        const yakin = window.confirm("Yakin ingin menhapus menu ini?")

        if(!yakin) return;

        try {
           const response = await fetch(`/api/menus/${id}`, {
           method: "DELETE",
        });

            const data = await response.json();

            if(!response.ok) {
                throw new Error(data.message || "Gagal menghapus data");
            }

            setMessage(data.message || "Menu Berhasil dihapus");
            await loadData();
        } catch (error) {
            setMessage(
                error instanceof Error ? error.message : "Terjadi kesalahan"
            )
        }


    }

    function resetForm() {
    setEditingId(null);
    setName("");
    setCategoryId("");
    setPrice("");
    setIsActive(true);
}

    function formatRupiah(value: number | string) {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0,
        }).format(Number(value));
    }
    return(
        <div className="min-h-screen bg-[#f5f6fa] lg:flex">
      <Sidebar role="manager" activePath="/manajer/menu" />

      <main className="min-w-0 flex-1 p-5 sm:p-8">
        <div className="mx-auto max-w-[1500px]">
        <div className="mb-6">
          <p className="text-sm font-medium text-amber-700">Manajemen / Menu</p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Manajemen Menu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola daftar menu CafeSenja.
          </p>
        </div>

        {/* FORM MENU */}
        <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-slate-800">
            {editingId ? "Edit Menu" : "Tambah Menu"}
          </h2>

          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium">
                Nama Menu
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Kopi Senja"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Kategori
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              >
                <option value="">Pilih kategori</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Harga
              </label>
              <input
                type="number"
                min="1"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Contoh: 18000"
                className="w-full rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
              />
            </div>

            <div className="flex items-center gap-2 pt-6">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                id="isActive"
              />
              <label htmlFor="isActive" className="text-sm">
                Menu aktif
              </label>
            </div>

            <div className="flex flex-wrap gap-2 md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-amber-500 px-5 py-2.5 text-white hover:bg-amber-600 disabled:opacity-50"
              >
                {saving
                  ? "Menyimpan..."
                  : editingId
                    ? "Simpan Perubahan"
                    : "Tambah Menu"}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
              )}
            </div>
          </form>

          {message && (
            <p className="mt-4 text-sm text-slate-600">{message}</p>
          )}
        </section>

        {/* TABEL MENU */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
            <h2 className="font-bold text-slate-900">Daftar Menu</h2>
            <p className="mt-1 text-sm text-slate-500">{menus.length} menu terdaftar</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1020px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="whitespace-nowrap px-5 py-3">No.</th>
                  <th className="px-5 py-3">Nama Menu</th>
                  <th className="px-5 py-3">Kategori</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Harga Jual</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">HPP</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Laba Kotor</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Margin</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-slate-500">
                      Memuat menu...
                    </td>
                  </tr>
                ) : menus.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-5 py-10 text-center text-slate-500">
                      Belum ada menu.
                    </td>
                  </tr>
                ) : (
                  menus.map((menu, index) => {
                    const category = categories.find((item) => item.id === menu.categoryId);
                    const status = getMenuAvailabilityStatus(
                      menu.isActive,
                      menu.availableQuantity
                    );
                    const statusStyle = status === "Habis"
                      ? "bg-rose-50 text-rose-700"
                      : status === "Aktif"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600";

                    return (
                      <tr key={menu.id} className="transition-colors hover:bg-slate-50/80">
                        <td className="px-5 py-4 text-slate-500">{index + 1}</td>
                        <td className="px-5 py-4 font-semibold text-slate-800">{menu.name}</td>
                        <td className="px-5 py-4 text-slate-600">{category?.name || "-"}</td>
                        <td className="whitespace-nowrap px-5 py-4 text-right text-slate-700">
                          {formatRupiah(menu.price)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right text-slate-700">
                          {menu.hpp === null ? "Belum ada resep valid" : formatRupiah(menu.hpp)}
                        </td>
                        <td className={`whitespace-nowrap px-5 py-4 text-right font-semibold ${
                          menu.grossProfit !== null && menu.grossProfit < 0
                            ? "text-rose-700"
                            : "text-emerald-700"
                        }`}>
                          {menu.grossProfit === null ? "—" : formatRupiah(menu.grossProfit)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-4 text-right text-slate-700">
                          {menu.marginPercent === null
                            ? "—"
                            : `${menu.marginPercent.toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle}`}>
                            {status}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleEdit(menu)}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDelete(menu.id)}
                              className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                            >
                              Hapus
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
    </div>
    );
}
