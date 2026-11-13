
import Link from "next/link";

const links = [
  { href: "/", label: "Beranda" },
  { href: "/kasir", label: "POS Kasir" },
  { href: "/kasir/pesanan", label: "Daftar Pesanan" },
];

export default function Sidebar() {
  return (
    <header className="w-full border-b border-slate-200 bg-white px-6 py-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        
        {/* Logo */}
        <div>
          <h1 className="text-xl font-bold text-amber-800">
            CafeSenja
          </h1>
          <p className="text-xs text-slate-500">
            Sistem Kedai Kopi
          </p>
        </div>

        {/* Navigasi horizontal */}
        <nav className="flex flex-wrap items-center gap-2">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-amber-50 hover:text-amber-800"
            >
              {link.label}
            </Link>
          ))}
        </nav>

      </div>
    </header>
  );
}