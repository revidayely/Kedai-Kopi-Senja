
import { connection, NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getSession } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

type Role = "manager" | "cashier";

type StaffUser = {
  id: string;
  name: string;
  phone: string | null;
  role: Role;
};

export async function authorizeApiRequest(
  allowedRoles: Role[]
): Promise<{ user: StaffUser } | { response: NextResponse }> {
  const session = await getSession();

  if (!session) {
    return {
      response: NextResponse.json({ message: "Silakan login terlebih dahulu" }, { status: 401 }),
    };
  }

  if (!/^[1-9]\d*$/.test(session.id)) {
    return {
      response: NextResponse.json({ message: "Sesi tidak valid" }, { status: 401 }),
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: BigInt(session.id) },
    select: { id: true, name: true, phone: true, role: true },
  });

  if (!user || (user.role !== "manager" && user.role !== "cashier")) {
    return {
      response: NextResponse.json({ message: "Akun staf tidak ditemukan" }, { status: 401 }),
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      response: NextResponse.json({ message: "Anda tidak memiliki akses ke fitur ini" }, { status: 403 }),
    };
  }

  return {
    user: {
      id: user.id.toString(),
      name: user.name,
      phone: user.phone,
      role: user.role,
    },
  };
}

export async function requireRole(role: Role) {
  await connection();
  const session = await getSession();

  if (!session) {
    redirect("/login");
  }

  // Periksa kembali akun dan role langsung dari database
  const user = await prisma.user.findUnique({
    where: {
      id: BigInt(session.id),
    },
    select: {
      id: true,
      name: true,
      phone: true,
      role: true,
    },
  });

  // Akun sudah tidak ditemukan
  if (!user) {
    redirect("/login");
  }

  // Akun pelanggan tidak boleh masuk halaman staf
  if (user.role !== "manager" && user.role !== "cashier") {
    redirect("/login");
  }

  // Periksa kesesuaian hak akses
  if (user.role !== role) {
    if (user.role === "manager") {
      redirect("/manajer");
    }

    redirect("/kasir");
  }

  return {
    id: user.id.toString(),
    name: user.name,
    phone: user.phone,
    role: user.role,
  };
}
