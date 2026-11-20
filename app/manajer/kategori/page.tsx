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
     <div className="min-h-screen bg-[#f5f6fa] lg:flex">
      <Sidebar role="manager" activePath="/manajer/kategori" />

      <main className="min-w-0 flex-1 p-5 sm:p-8">
        <div className="mx-auto max-w-[1500px]">
          <div className="mb-6">
            <p className="text-sm font-medium text-amber-700">Manajemen / Kategori</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">
              Manajemen Kategori
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Kelola kategori menu CafeSenja.
            </p>
          </div>

        {/* FORM KATEGORI */}
        <section className="mb-6 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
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
              className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-100"
            />

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-amber-500 px-5 py-2.5 font-medium text-white hover:bg-amber-600 disabled:opacity-50"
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
                className="rounded-xl border border-slate-200 px-5 py-2.5 text-slate-600 hover:bg-slate-50"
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
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="p-4">No.</th>
                <th className="p-4">Nama Kategori</th>
                <th className="p-4">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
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
                  <tr key={category.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="px-5 py-4 text-slate-500">{index + 1}</td>
                    <td className="px-5 py-4 font-semibold text-slate-800">
                      {category.name}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(category)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        Edit
                      </button>

                      <button
                        onClick={() => handleDelete(category.id)}
                        className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
                      >
                        Hapus
                      </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          </div>
        </section>
        </div>
      </main>
    </div>
  )

}
