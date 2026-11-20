import Link from "next/link";

type SidebarProps = {
  role: "cashier" | "manager";
  activePath: string;
  userName?: string;
};

const linksByRole = {
  cashier: [
    { href: "/kasir", label: "Buat Pesanan", icon: "POS" },
    { href: "/kasir/pesanan", label: "Daftar Pesanan", icon: "PS" },
    { href: "/kasir/password", label: "Ganti Password", icon: "PW" },
  ],
  manager: [
    { href: "/manajer", label: "Dashboard", icon: "DB" },
    { href: "/manajer/laporan", label: "Laporan Penjualan", icon: "LP" },
    { href: "/manajer/bahan", label: "Bahan Baku", icon: "BB" },
    { href: "/manajer/kategori", label: "Kategori", icon: "KT" },
    { href: "/manajer/menu", label: "Menu", icon: "MN" },
    { href: "/manajer/resep", label: "Resep", icon: "RP" },
    { href: "/manajer/import", label: "Import CSV", icon: "IM" },
    { href: "/manajer/password", label: "Ganti Password", icon: "PW" },
  ],
};

export default function Sidebar({ role, activePath, userName }: SidebarProps) {
  const isManager = role === "manager";
  const links = linksByRole[role];

  return (
    <aside className="flex shrink-0 flex-col bg-[#172235] text-slate-300 lg:min-h-screen lg:w-[250px]">
      <div className="flex items-center gap-3 px-5 py-5 sm:px-6">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-xl text-white">
          ☕
        </div>
        <div>
          <p className="font-bold tracking-wide text-white">Kedai Kopi Senja</p>
          <p className="mt-0.5 text-xs text-slate-400">
            {isManager ? "Panel manajemen" : "Sistem kasir"}
          </p>
        </div>
      </div>

      <nav
        aria-label={`Navigasi ${isManager ? "manajer" : "kasir"}`}
        className="flex flex-wrap gap-1 px-4 pb-4 lg:flex-1 lg:flex-col"
      >
        <p className="hidden px-3 pb-2 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500 lg:block">
          {isManager ? "Menu utama" : "Transaksi"}
        </p>
        {links.map((link) => {
          const active = activePath === link.href;

          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition lg:py-3 ${
                active
                  ? "bg-amber-500 text-white shadow-lg shadow-amber-950/20"
                  : "text-slate-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold ${
                  active ? "bg-white/15" : "bg-white/5 text-slate-400"
                }`}
              >
                {link.icon}
              </span>
              <span>{link.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto border-t border-white/10 p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-slate-600 font-semibold text-white">
            {userName?.slice(0, 1).toUpperCase() || (isManager ? "M" : "K")}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">
              {userName || (isManager ? "Manajer" : "Kasir")}
            </p>
            <p className="text-xs text-slate-400">
              {isManager ? "Manajer" : "Kasir"}
            </p>
          </div>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="rounded-lg px-2 py-2 text-xs text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              Keluar
            </button>
          </form>
        </div>
      </div>
    </aside>
  );
}
