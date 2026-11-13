import Link from "next/link";
import Siderbar from "./components/Sidebar";
import StatCard from "./components/Statcard";

export default function HomePage() {
  return (
    <div className="min-h-screen">
      <Siderbar />
      <main className="p-6 md:p-10">
        <h2 className="text-sm text-amber-800 font-semibold">Selamat Datang di Kedai kopi senja</h2>

      {/* <div className="mt-8 grid gap-4 sm:*:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Stauts Project" value="Frontend" note="Data Simulasi"/>
        <StatCard label="Moduk Aktif" value="POS KASIR" note="Tahap Awal"/>
        <StatCard label="Database" value="Belum Terhebung" note=""/>
      </div> */}

      <Link 
      href="/kasir"
      className="inline-block mt-8 rounded-lg bg-amber-800 px-5 py-3 text-white hover:bg-amber-900">
        Buka POS Kasir
      </Link>
      </main>
    </div>
  )
}