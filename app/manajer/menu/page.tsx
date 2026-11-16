"use client";

import { use, useEffect, useState, useTransition} from "react";
import Sidebar from "@/app/components/Sidebar";

type category = {
    id:string;
    name: string;
};

type Menu= {
    id: string;
    name: string;
    categoryId: string;
    price: number | string
    isActive: boolean;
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

    async function loadData() {
        try {
            setLoading(true);

  const [menuResponse, categoryResponse] = await Promise.all([
        fetch("/api/menus"),
        fetch("/api/categories"),
      ]);
      const MenuData = await menuResponse.json();
      const categoryData = await categoryResponse.json();

      if (!menuResponse.ok) {
        throw new Error (MenuData.message || "Gagal mengambil menu")
      }
      if (!categoryResponse.ok) {
        throw new Error(categoryData.message || "gagal mengambil kategori");
      }

      setMenus(MenuData);
      setCategories(categoryData);
     } catch (error) {
        setMessage(
            error instanceof Error ? error.message :"Terja Kesalahan"
        );
     } finally {
        setLoading(false)
     }
    }

    useEffect(() => {
        void loadData();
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
            const response = await fetch(`app/api/menus/${id}`, {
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
        <div className="min-h-screen md:flex bg-slate-50">
      <Sidebar />

      <main className="flex-1 p-6 md:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-800">
            Manajemen Menu
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola daftar menu CafeSenja.
          </p>
        </div>

        {/* FORM MENU */}
        <section className="mb-6 rounded-xl border bg-white p-5">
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
                className="w-full rounded-lg border px-4 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Kategori
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full rounded-lg border px-4 py-2"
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
                className="w-full rounded-lg border px-4 py-2"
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
                className="rounded-lg bg-amber-600 px-5 py-2 text-white hover:bg-amber-700 disabled:opacity-50"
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
                  className="rounded-lg border px-5 py-2"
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
        <section className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="p-4">No.</th>
                <th className="p-4">Nama Menu</th>
                <th className="p-4">Kategori</th>
                <th className="p-4">Harga</th>
                <th className="p-4">Status</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center">
                    Memuat menu...
                  </td>
                </tr>
              ) : menus.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-slate-500">
                    Belum ada menu.
                  </td>
                </tr>
              ) : (
                menus.map((menu, index) => {
                  const category = categories.find(
                    (item) => item.id === menu.categoryId
                  );

                  return (
                    <tr key={menu.id} className="border-t">
                      <td className="p-4">{index + 1}</td>
                      <td className="p-4 font-medium">{menu.name}</td>
                      <td className="p-4">
                        {category?.name || "-"}
                      </td>
                      <td className="p-4">
                        {formatRupiah(menu.price)}
                      </td>
                      <td className="p-4">
                        {menu.isActive ? "Aktif" : "Nonaktif"}
                      </td>
                      <td className="p-4">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEdit(menu)}
                            className="rounded-md bg-blue-100 px-3 py-1.5 text-blue-700"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => handleDelete(menu.id)}
                            className="rounded-md bg-red-100 px-3 py-1.5 text-red-700"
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
        </section>
      </main>
    </div>
    );
}

