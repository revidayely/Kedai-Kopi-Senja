import { requireRole } from "@/app/lib/authorization";

export const instant = false;

export default async function ManajerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireRole("manager");

  return children;
}
