
import { connection, NextResponse } from "next/server";
import { getSession, deleteSession } from "@/app/lib/auth";
import { prisma } from "@/app/lib/prisma";

export async function GET() {
  try {
    await connection();
    const session = await getSession();

    if (!session) {
      return NextResponse.json(
        { message: "Belum login" },
        { status: 401 }
      );
    }

    // Ambil data terbaru dari database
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

    if (!user) {
  await deleteSession();

  return NextResponse.json(
    { message: "Akun tidak ditemukan" },
    { status: 401 }
  );
}

    return NextResponse.json({
      user: {
        id: user.id.toString(),
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("SESSION ERROR:", error);

    return NextResponse.json(
      { message: "Terjadi kesalahan pada server" },
      { status: 500 }
    );
  }
}
