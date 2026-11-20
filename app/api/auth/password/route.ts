import { NextResponse } from "next/server";
import { hashPassword, verifyPassword } from "@/app/lib/auth";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { prisma } from "@/app/lib/prisma";

type PasswordRequest = {
  currentPassword?: unknown;
  newPassword?: unknown;
  confirmPassword?: unknown;
};

export async function PATCH(request: Request) {
  try {
    const authorization = await authorizeApiRequest(["manager", "cashier"]);
    if ("response" in authorization) return authorization.response;

    let parsedBody: unknown;
    try {
      parsedBody = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Format permintaan tidak valid" },
        { status: 400 }
      );
    }

    if (typeof parsedBody !== "object" || parsedBody === null || Array.isArray(parsedBody)) {
      return NextResponse.json(
        { message: "Format permintaan tidak valid" },
        { status: 400 }
      );
    }

    const body = parsedBody as PasswordRequest;
    const { currentPassword, newPassword, confirmPassword } = body;
    if (
      typeof currentPassword !== "string" ||
      typeof newPassword !== "string" ||
      typeof confirmPassword !== "string" ||
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return NextResponse.json(
        { message: "Semua kolom password wajib diisi" },
        { status: 400 }
      );
    }

    if (newPassword.length < 8 || new TextEncoder().encode(newPassword).length > 72) {
      return NextResponse.json(
        { message: "Password baru harus 8 karakter atau lebih dan maksimal 72 byte" },
        { status: 400 }
      );
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { message: "Konfirmasi password baru tidak cocok" },
        { status: 400 }
      );
    }

    if (newPassword === currentPassword) {
      return NextResponse.json(
        { message: "Password baru harus berbeda dari password lama" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: BigInt(authorization.user.id) },
      select: { passwordHash: true },
    });

    if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
      return NextResponse.json(
        { message: "Password lama tidak sesuai" },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: BigInt(authorization.user.id) },
      data: { passwordHash: await hashPassword(newPassword) },
    });

    return NextResponse.json({ message: "Password berhasil diperbarui" });
  } catch (error) {
    console.error("CHANGE PASSWORD ERROR:", error);
    return NextResponse.json(
      { message: "Gagal mengubah password" },
      { status: 500 }
    );
  }
}
