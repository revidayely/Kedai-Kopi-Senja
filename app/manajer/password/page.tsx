import Sidebar from "@/app/components/Sidebar";
import PasswordChangeForm from "@/app/components/PasswordChangeForm";
import { requireRole } from "@/app/lib/authorization";

export const instant = false;

export default async function ManagerPasswordPage() {
  const user = await requireRole("manager");

  return (
    <div className="min-h-screen bg-[#f5f6fa] text-slate-800 lg:flex">
      <Sidebar role="manager" activePath="/manajer/password" userName={user.name} />
      <main className="min-w-0 flex-1">
        <header className="border-b border-slate-200 bg-white px-5 py-4 sm:px-8">
          <p className="text-xs font-medium text-amber-700">Manager / Keamanan akun</p>
          <h1 className="mt-1 text-lg font-bold text-slate-900">Ganti Password</h1>
        </header>
        <div className="mx-auto max-w-[1500px] space-y-5 p-5 sm:p-8">
          <section>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Perbarui password akun</h2>
            <p className="mt-1 text-sm text-slate-500">
              Masukkan password saat ini untuk mengatur password baru.
            </p>
          </section>
          <PasswordChangeForm />
        </div>
      </main>
    </div>
  );
}
