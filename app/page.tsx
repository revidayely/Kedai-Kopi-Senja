import { getSession } from "@/app/lib/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";

export const instant = false;

export default async function HomePage() {
  await connection();
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  if (session.role === "manager") {
    redirect("/manajer");
  }

  redirect("/kasir");
}