
import { requireRole } from "@/app/lib/authorization";
import KasirClient from "./KasirClient";

export const instant = false;

export default async function KasirPage() {
  const user = await requireRole("cashier");

  return <KasirClient user={{ ...user, role: "cashier" as const }} />;
}
