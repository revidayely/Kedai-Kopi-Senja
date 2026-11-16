"use client";

import React, { useEffect, useState } from "react";
import Sidebar from "@/app/components/Sidebar";


type Category = {
    id:string;
    name:string;
}

export default function KategoriPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  // READ: mengambil kategori dari database
  async function loadCategories() {
    try {
      setLoading(true);

      const response = await fetch("/api/categories");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Gagal mengambil kategori");
      }

      setCategories(data);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Terjadi kesalahan"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCategories();
  }, []);

  // CREATE dan UPDATE
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!name.trim()) {
      setMessage("Nama kategori wajib diisi");
      return;
    }

    try {
      setSaving(true);
      setMessage("");

      const url = editingId
        ? `/api/categories/${editingId}`
        : "/api/categories";

      const response = await fetch(url, {
        method: editingId ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Gagal menyimpan kategori");
      }

      setName("");
      setEditingId(null);
      setMessage(
        editingId
          ? "Kategori berhasil diperbarui"
          : "Kategori berhasil ditambahkan"
      );

      await loadCategories();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Terjadi kesalahan"
      );
    } finally {
      setSaving(false);
    }
  }

   
  function handleEdit(category: Category) {
    setEditingId(category.id);
    setName(category.name);
    setMessage("");
  }

   //Edit
  async function handleDelete(id: string) {
    const yakin = window.confirm(
        "Apakah Kamu yakin ingin menghapus kategori ini?"
    );

    if(!yakin) return;
    
    try {
        const response = await fetch(`/api/categories/${id}`,{
            method: "DELETE"
        });
        const data = await response.json()

        if (!response.ok) {
            throw new Error(data.message || "Gagal Menghapus Katergori")
        }

        setMessage(data.message);
        await loadCategories();
    
    } catch (error) {
        setMessage(
            error instanceof Error? error.message: "Terjadi Kesalahan"
        );
    }
  }

  function cancelEdit() {
    setEditingId(null);
    setName("");
    setMessage("");
  }

  return (
     <div className="min-h-screen md:flex bg-slate-50">
      <Sidebar />

      <main className="flex-1 p-6 md:p-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-slate-800">
            Manajemen Kategori
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kelola kategori menu CafeSenja.
          </p>
        </div>

        {/* FORM KATEGORI */}
        <section className="mb-6 rounded-xl border bg-white p-5">
          <h2 className="mb-4 font-semibold text-slate-800">
            {editingId ? "Edit Kategori" : "Tambah Kategori"}
          </h2>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masukkan nama kategori"
              maxLength={100}
              className="flex-1 rounded-lg border px-4 py-2 outline-none focus:border-amber-500"
            />

            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-amber-600 px-5 py-2 font-medium text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {saving
                ? "Menyimpan..."
                : editingId
                  ? "Simpan Perubahan"
                  : "Tambah Kategori"}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border px-5 py-2"
              >
                Batal
              </button>
            )}
          </form>

          {message && (
            <p className="mt-3 text-sm text-slate-600">
              {message}
            </p>
          )}
        </section>

        {/* TABEL KATEGORI */}
        <section className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="p-4">No.</th>
                <th className="p-4">Nama Kategori</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={3} className="p-6 text-center">
                    Memuat kategori...
                  </td>
                </tr>
              ) : categories.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="p-6 text-center text-slate-500"
                  >
                    Belum ada kategori.
                  </td>
                </tr>
              ) : (
                categories.map((category, index) => (
                  <tr key={category.id} className="border-t">
                    <td className="p-4">{index + 1}</td>
                    <td className="p-4 font-medium">
                      {category.name}
                    </td>
                    <td className="flex gap-2 p-4">
                      <button
                        onClick={() => handleEdit(category)}
                        className="rounded-md bg-blue-100 px-3 py-1.5 text-blue-700 hover:bg-blue-200"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(category.id)}
                        className="rounded-md bg-red-100 px-3 py-1.5 text-red-700 hover:bg-red-200"
                      >
                        Hapus
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </section>
      </main>
    </div>
  )

}

