import { requireRole } from "@/app/lib/authorization";

export const instant = false;

export default async function KasirLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireRole("cashier");

  return children;
}
