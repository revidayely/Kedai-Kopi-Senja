import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { getOrderStockToReturn } from "@/app/lib/order-stock";
import {
  canTransitionOrderStatus,
  type OrderStatus,
} from "@/app/lib/order-status";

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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Data perubahan status tidak valid" },
        { status: 400 }
      );
    }

    const status =
      typeof body === "object" && body !== null && "status" in body
        ? body.status
        : undefined;

    if (
      status !== "diproses" &&
      status !== "selesai" &&
      status !== "dibatalkan"
    ) {
      return NextResponse.json(
        { message: "Status pesanan tidak valid" },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (transaction) => {
      const pesanan = await transaction.order.findFirst({
        where: {
          id: BigInt(id),
          userId: BigInt(authorization.user.id),
        },
        select: {
          id: true,
          status: true,
        },
      });

      if (!pesanan) return { error: "NOT_FOUND" as const };

      const statusSaatIni = pesanan.status as OrderStatus;
      if (!canTransitionOrderStatus(statusSaatIni, status)) {
        return {
          error: "INVALID_TRANSITION" as const,
          currentStatus: statusSaatIni,
        };
      }

      let stockToReturn: ReturnType<typeof getOrderStockToReturn> = [];
      if (status === "dibatalkan") {
        const stockMovements = await transaction.stockMovement.findMany({
          where: {
            orderId: pesanan.id,
            type: { in: ["out", "return"] },
          },
          select: {
            type: true,
            quantity: true,
            ingredientId: true,
            ingredient: { select: { name: true } },
          },
        });
        const outgoingMovements = stockMovements.filter(
          (movement) => movement.type === "out"
        );

        if (outgoingMovements.length === 0) {
          return { error: "STOCK_HISTORY_MISSING" as const };
        }

        stockToReturn = getOrderStockToReturn(
          stockMovements.map((movement) => ({
            ingredientId: movement.ingredientId.toString(),
            ingredientName: movement.ingredient.name,
            type: movement.type as "out" | "return",
            quantity: Number(movement.quantity),
          }))
        );
      }

      const updated = await transaction.order.updateMany({
        where: {
          id: pesanan.id,
          userId: BigInt(authorization.user.id),
          status: statusSaatIni,
        },
        data: { status },
      });

      if (updated.count !== 1) return { error: "INVALID_TRANSITION" as const };

      for (const returnedStock of stockToReturn) {
        await transaction.ingredient.update({
          where: { id: BigInt(returnedStock.ingredientId) },
          data: { stock: { increment: returnedStock.quantity } },
        });
        await transaction.stockMovement.create({
          data: {
            ingredientId: BigInt(returnedStock.ingredientId),
            userId: BigInt(authorization.user.id),
            orderId: pesanan.id,
            type: "return",
            quantity: returnedStock.quantity,
            note: `Pengembalian stok pesanan #${pesanan.id.toString()}`,
          },
        });
      }

      return {
        data: {
          id: pesanan.id.toString(),
          status,
          returnedStock: stockToReturn,
        },
      };
    });

    if (result.error === "NOT_FOUND") {
      return NextResponse.json(
        { message: "Pesanan tidak ditemukan" },
        { status: 404 }
      );
    }

    if (result.error === "STOCK_HISTORY_MISSING") {
      return NextResponse.json(
        {
          message: "Riwayat pemakaian stok pesanan ini belum terhubung. Pembatalan ditolak agar stok tidak salah.",
        },
        { status: 409 }
      );
    }

    if (result.error === "INVALID_TRANSITION") {
      const statusSaatIni = result.currentStatus;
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

    return NextResponse.json({
      message: status === "dibatalkan"
        ? "Pesanan berhasil dibatalkan dan stok dikembalikan."
        : "Status pesanan berhasil diperbarui",
      data: result.data,
    });
  } catch (error) {
    console.error("PATCH ORDER STATUS ERROR:", error);
    return NextResponse.json(
      { message: "Gagal mengubah status pesanan" },
      { status: 500 }
    );
  }
}
