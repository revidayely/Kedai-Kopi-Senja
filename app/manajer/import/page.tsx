"use client";

import { useState, type FormEvent } from "react";
import Sidebar from "@/app/components/Sidebar";

type ImportType = "ingredients" | "menus" | "recipes" | "all";
type DataType = Exclude<ImportType, "all">;
type ImportSummary = Record<DataType, { succeeded: number[]; skipped: number[] }>;
type ImportFailure = { type: DataType; row: number; message: string };
type ImportNote = { type: DataType; row: number; message: string };

const typeLabels: Record<DataType, string> = {
  ingredients: "Bahan",
  menus: "Menu",
  recipes: "Resep",
};

export default function ImportCsvPage() {
  const [type, setType] = useState<ImportType>("all");
  const [csv, setCsv] = useState("");
  const [menuCsv, setMenuCsv] = useState("");
  const [ingredientsCsv, setIngredientsCsv] = useState("");
  const [menusCsv, setMenusCsv] = useState("");
  const [recipesCsv, setRecipesCsv] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [results, setResults] = useState<ImportSummary | null>(null);
  const [failed, setFailed] = useState<ImportFailure[]>([]);
  const [notes, setNotes] = useState<ImportNote[]>([]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError("");
    setResults(null);
    setFailed([]);
    setNotes([]);

    try {
      const body =
        type === "all"
          ? { type, ingredientsCsv, menusCsv, recipesCsv }
          : { type, csv, ...(type === "recipes" ? { menuCsv } : {}) };
      const response = await fetch("/api/import/csv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Gagal mengimpor CSV");

      setMessage(typeof data.message === "string" ? data.message : "Import selesai");
      if (data.results) setResults(data.results as ImportSummary);
      setFailed(Array.isArray(data.failed) ? data.failed : []);
      setNotes(Array.isArray(data.notes) ? data.notes : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengimpor CSV");
    } finally {
      setLoading(false);
    }
  }

  async function readFile(file: File | undefined, setContent: (value: string) => void) {
    if (!file) return;
    try {
      setContent(await file.text());
      setError("");
    } catch {
      setError(`File "${file.name}" tidak dapat dibaca`);
    }
  }

  const canSubmit =
    type === "all"
      ? Boolean(ingredientsCsv.trim() && menusCsv.trim() && recipesCsv.trim())
      : type === "recipes"
        ? Boolean(csv.trim() && menuCsv.trim())
        : Boolean(csv.trim());

  return (
    <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
      <Sidebar role="manager" activePath="/manajer/import" />
      <main className="min-w-0 flex-1 p-5 sm:p-8">
        <div className="mx-auto max-w-[1000px] space-y-6">
          <section>
            <p className="text-sm font-medium text-amber-700">Manajemen / Import CSV</p>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">Import Data CSV</h1>
            <p className="mt-1 text-sm text-slate-500">
              Impor bahan, menu, atau resep dari file CSV tanpa menghapus data lama.
            </p>
          </section>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}
          {message && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              {message}
            </div>
          )}

          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">Jenis data</label>
                <select
                  value={type}
                  onChange={(event) => {
                    setType(event.target.value as ImportType);
                    setCsv("");
                    setMenuCsv("");
                    setError("");
                    setMessage("");
                  }}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-amber-500"
                >
                  <option value="all">Paket lengkap (bahan, menu, resep)</option>
                  <option value="ingredients">Bahan baku</option>
                  <option value="menus">Menu</option>
                  <option value="recipes">Resep</option>
                </select>
              </div>

              {type === "all" ? (
                <>
                  <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    Pilih ketiga file. Sistem memproses bahan, lalu menu, kemudian resep agar kode
                    menu di resep dapat dicocokkan. Kategori menu harus sudah tersedia.
                  </p>
                  {(
                    [
                      ["ingredientsCsv", "File bahan.csv", ingredientsCsv, setIngredientsCsv],
                      ["menusCsv", "File menu.csv", menusCsv, setMenusCsv],
                      ["recipesCsv", "File resep.csv", recipesCsv, setRecipesCsv],
                    ] as const
                  ).map(([key, label, content, setter]) => (
                    <div key={key}>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        {label}
                      </label>
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={(event) => void readFile(event.target.files?.[0], setter)}
                        className="block w-full rounded-xl border border-slate-200 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        {content ? "File siap diproses" : "Belum ada file dipilih"}
                      </p>
                    </div>
                  ))}
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      File {type === "ingredients" ? "bahan" : type === "menus" ? "menu" : "resep"}.csv
                    </label>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(event) => void readFile(event.target.files?.[0], setCsv)}
                      className="block w-full rounded-xl border border-slate-200 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
                    />
                  </div>
                  {type === "recipes" && (
                    <div>
                      <label className="mb-2 block text-sm font-semibold text-slate-700">
                        File menu.csv untuk mencocokkan kode menu
                      </label>
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        onChange={(event) => void readFile(event.target.files?.[0], setMenuCsv)}
                        className="block w-full rounded-xl border border-slate-200 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium"
                      />
                    </div>
                  )}
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Isi CSV
                    </label>
                    <textarea
                      value={csv}
                      onChange={(event) => setCsv(event.target.value)}
                      rows={10}
                      placeholder={
                        type === "ingredients"
                          ? "kode,nama_bahan,stok_awal,satuan,harga_per_satuan"
                          : type === "menus"
                            ? "kode,nama_menu,kategori,harga_jual"
                            : "kode_menu,nama_bahan,takaran,satuan"
                      }
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 font-mono text-xs outline-none focus:border-amber-500"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading || !canSubmit}
                className="rounded-xl bg-amber-500 px-5 py-3 text-sm font-semibold text-white hover:bg-amber-600 disabled:bg-slate-300"
              >
                {loading ? "Mengimpor..." : type === "all" ? "Import Paket CSV" : "Mulai Import"}
              </button>
            </form>
          </section>

          {results && (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-slate-900">Ringkasan import</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {(Object.keys(typeLabels) as DataType[]).map((dataType) => (
                  <div key={dataType} className="rounded-xl bg-slate-50 p-4 text-sm">
                    <p className="font-semibold text-slate-800">{typeLabels[dataType]}</p>
                    <p className="mt-1 text-slate-600">
                      {results[dataType]?.succeeded.length ?? 0} berhasil ·{" "}
                      {results[dataType]?.skipped.length ?? 0} dilewati
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {failed.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-bold text-slate-900">Baris gagal</h2>
              </div>
              <div className="divide-y divide-slate-100 px-5">
                {failed.map((item) => (
                  <p key={`${item.type}-${item.row}`} className="py-3 text-sm text-slate-600">
                    <span className="font-semibold text-rose-600">
                      {typeLabels[item.type]} · Baris {item.row}:{" "}
                    </span>
                    {item.message}
                  </p>
                ))}
              </div>
            </section>
          )}

          {notes.length > 0 && (
            <section className="rounded-2xl border border-sky-200 bg-sky-50 p-5">
              <h2 className="font-bold text-sky-900">Pencocokan nama bahan</h2>
              <div className="mt-2 space-y-1">
                {notes.map((item) => (
                  <p key={`${item.type}-${item.row}`} className="text-sm text-sky-800">
                    Resep · Baris {item.row}: {item.message}
                  </p>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
