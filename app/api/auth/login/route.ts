
import { connection, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import {
  createSession,
  verifyPassword,
} from "@/app/lib/auth";

export async function POST(request: NextRequest) {
  try {
    await connection();
    const body = await request.json();

    const username = body.username?.trim();
    const password = body.password;

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username ||
      !password
    ) {
      return NextResponse.json(
        { message: "Username dan password wajib diisi" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user || !user.username) {
      return NextResponse.json(
        { message: "Username atau password salah" },
        { status: 401 }
      );
    }

    if (user.role !== "manager" && user.role !== "cashier") {
      return NextResponse.json(
        { message: "Akun tidak memiliki akses staf" },
        { status: 403 }
      );
    }

    const passwordValid = await verifyPassword(
      password,
      user.passwordHash
    );

    if (!passwordValid) {
      return NextResponse.json(
        { message: "Username atau password salah" },
        { status: 401 }
      );
    }

    await createSession({
      id: user.id.toString(),
      name: user.name,
      phone: user.phone,
      role: user.role,
    });

    return NextResponse.json({
      message: "Login berhasil",
      user: {
        id: user.id.toString(),
        name: user.name,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan pada server" },
      { status: 500 }
    );
  }
}
