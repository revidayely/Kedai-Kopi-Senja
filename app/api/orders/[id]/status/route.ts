import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";

type StatusPesanan = "baru" | "diproses" | "selesai" | "dibatalkan";

const perubahanStatus: Record<StatusPesanan, StatusPesanan[]> = {
  baru: ["diproses", "dibatalkan"],
  diproses: ["selesai"],
  selesai: [],
  dibatalkan: [],
};

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authorization = await authorizeApiRequest(["cashier"]);
    if ("response" in authorization) return authorization.response;

    const { id } = await params;
    if (!/^[1-9]\d*$/.test(id)) {
      return NextResponse.json(
        { message: "ID pesanan tidak valid" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const status = body.status as StatusPesanan;

    if (!["diproses", "selesai", "dibatalkan"].includes(status)) {
      return NextResponse.json(
        { message: "Status pesanan tidak valid" },
        { status: 400 }
      );
    }

    const pesanan = await prisma.order.findFirst({
      where: {
        id: BigInt(id),
        userId: BigInt(authorization.user.id),
      },
      select: {
        id: true,
        status: true,
      },
    });

    if (!pesanan) {
      return NextResponse.json(
        { message: "Pesanan tidak ditemukan" },
        { status: 404 }
      );
    }

    const statusSaatIni = pesanan.status as StatusPesanan;
    if (!perubahanStatus[statusSaatIni].includes(status)) {
      if (statusSaatIni === "selesai" || statusSaatIni === "dibatalkan") {
        return NextResponse.json(
          { message: `Pesanan yang sudah ${statusSaatIni === "selesai" ? "Selesai" : "Dibatalkan"} tidak dapat diubah` },
          { status: 409 }
        );
      }

      return NextResponse.json(
        { message: "Perubahan status tidak sesuai alur pesanan" },
        { status: 409 }
      );
    }

    const diperbarui = await prisma.order.update({
      where: { id: pesanan.id },
      data: { status },
      select: {
        id: true,
        status: true,
      },
    });

    return NextResponse.json({
      message: "Status pesanan berhasil diperbarui",
      data: {
        id: diperbarui.id.toString(),
        status: diperbarui.status,
      },
    });
  } catch (error) {
    console.error("PATCH ORDER STATUS ERROR:", error);
    return NextResponse.json(
      { message: "Gagal mengubah status pesanan" },
      { status: 500 }
    );
  }
}
