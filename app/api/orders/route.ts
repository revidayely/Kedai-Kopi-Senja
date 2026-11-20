import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { authorizeApiRequest } from "@/app/lib/authorization";
import { calculateOrderTotals } from "@/app/lib/order-pricing";
import { aggregateIngredientRequirements } from "@/app/lib/order-stock";

class InsufficientOrderStockError extends Error {
  constructor(
    readonly ingredientName: string,
    readonly menuNames: string[]
  ) {
    super("INSUFFICIENT_ORDER_STOCK");
  }
}

export async function GET() {
  try {
    const authorization = await authorizeApiRequest(["manager", "cashier"]);
    if ("response" in authorization) return authorization.response;

    const orders = await prisma.order.findMany({
      where: authorization.user.role === "cashier"
        ? { userId: BigInt(authorization.user.id) }
        : undefined,
      include: {
        orderItems: true,
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      orders.map((order) => ({
        id: order.id.toString(),
        tableNumber: order.tableNumber,
        status: order.status,
        paymentMethod: order.paymentMethod,
        total: Number(order.total),
        subtotal: Number(order.subtotal),
        serviceCharge: Number(order.serviceCharge),
        taxAmount: Number(order.taxAmount),
        createdAt: order.createdAt.toISOString(),
        cashier: {
          id: order.user.id.toString(),
          name: order.user.name,
        },
        items: authorization.user.role === "cashier"
          ? order.orderItems.map((item) => ({
              id: item.id.toString(),
              menuId: item.menuId.toString(),
              menuName: item.menuNameSnapshot,
              quantity: item.quantity,
              unitPrice: Number(item.unitPriceSnapshot),
              subtotal: Number(item.subtotal),
            }))
          : order.orderItems.map((item) => ({
          id: item.id.toString(),
          menuId: item.menuId.toString(),
          menuName: item.menuNameSnapshot,
          quantity: item.quantity,
          unitPrice: Number(item.unitPriceSnapshot),
          unitHpp: Number(item.unitHppSnapshot),
          subtotal: Number(item.subtotal),
        })),
      }))
    );
  } catch (error) {
    console.error("GET ORDERS ERROR:", error);
    return NextResponse.json(
      { message: "Gagal mengambil daftar pesanan" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const authorization = await authorizeApiRequest(["cashier"]);
    if ("response" in authorization) return authorization.response;

    const body = await request.json();
    const tableNumber = typeof body.tableNumber === "string"
      ? body.tableNumber.trim()
      : "";
    const paymentMethod = body.paymentMethod === "qris" ? "qris" : "cash";
    const items = Array.isArray(body.items) ? body.items : [];

    if (!tableNumber || tableNumber.length > 10) {
      return NextResponse.json(
        { message: "Nomor meja wajib diisi" },
        { status: 400 }
      );
    }

    if (items.length === 0) {
      return NextResponse.json(
        { message: "Keranjang masih kosong" },
        { status: 400 }
      );
    }

    const normalizedItems: Array<{ menuId: string; quantity: number }> =
      items.map((item: { menuId?: unknown; quantity?: unknown }) => ({
      menuId: String(item.menuId ?? ""),
      quantity: Number(item.quantity),
      }));

    if (normalizedItems.some((item: { menuId: string; quantity: number }) =>
      !/^[1-9]\d*$/.test(item.menuId) ||
      !Number.isInteger(item.quantity) ||
      item.quantity <= 0
    )) {
      return NextResponse.json(
        { message: "Data item pesanan tidak valid" },
        { status: 400 }
      );
    }

    const order = await prisma.$transaction(async (transaction) => {
      let subtotal = 0;
      const menuIds = [...new Set(normalizedItems.map((item) => item.menuId))]
        .map((menuId) => BigInt(menuId));
      const menus = await transaction.menu.findMany({
        where: {
          id: { in: menuIds },
          isActive: true,
          deletedAt: null,
        },
        include: {
          recipes: { include: { ingredient: true } },
        },
      });
      const menusById = new Map(
        menus.map((menu) => [menu.id.toString(), menu])
      );
      const orderItems: Array<{
        menuId: bigint;
        menuNameSnapshot: string;
        quantity: number;
        unitPriceSnapshot: number;
        unitHppSnapshot: number;
        subtotal: number;
      }> = [];

      for (const item of normalizedItems) {
        const menuId = BigInt(item.menuId);
        const menu = menusById.get(item.menuId);

        if (!menu) {
          throw new Error(`MENU_TIDAK_TERSEDIA:${item.menuId}`);
        }

        const unitHpp = menu.recipes.reduce(
          (sum, recipe) => sum + Number(recipe.quantity) * Number(recipe.ingredient.costPerUnit),
          0
        );
        const unitPrice = Number(menu.price);
        const itemSubtotal = unitPrice * item.quantity;

        subtotal += itemSubtotal;
        orderItems.push({
          menuId,
          menuNameSnapshot: menu.name,
          quantity: item.quantity,
          unitPriceSnapshot: unitPrice,
          unitHppSnapshot: unitHpp,
          subtotal: itemSubtotal,
        });
      }

      const stockRequirements = aggregateIngredientRequirements(
        normalizedItems.flatMap((item) => {
          const menu = menusById.get(item.menuId);
          if (!menu) return [];

          return menu.recipes.map((recipe) => ({
            ingredientId: recipe.ingredientId.toString(),
            ingredientName: recipe.ingredient.name,
            menuName: menu.name,
            quantityPerPortion: Number(recipe.quantity),
            menuQuantity: item.quantity,
          }));
        })
      );

      for (const requirement of stockRequirements) {
        const deduction = await transaction.ingredient.updateMany({
          where: {
            id: BigInt(requirement.ingredientId),
            stock: { gte: requirement.requiredQuantity },
          },
          data: { stock: { decrement: requirement.requiredQuantity } },
        });

        if (deduction.count !== 1) {
          throw new InsufficientOrderStockError(
            requirement.ingredientName,
            requirement.menuNames
          );
        }
      }

      for (const item of normalizedItems) {
        const menu = menusById.get(item.menuId);
        if (!menu) continue;

        for (const recipe of menu.recipes) {
          const requiredStock =
            Math.round((Number(recipe.quantity) * item.quantity + Number.EPSILON) * 1000) / 1000;
          await transaction.stockMovement.create({
            data: {
              ingredientId: recipe.ingredientId,
              userId: BigInt(authorization.user.id),
              type: "out",
              quantity: requiredStock,
              note: `Pemakaian untuk pesanan menu ${menu.name}`,
            },
          });
        }
      }

      const totals = calculateOrderTotals(subtotal);

      return transaction.order.create({
        data: {
          userId: BigInt(authorization.user.id),
          tableNumber,
          status: "baru",
          paymentMethod,
          subtotal: totals.subtotal,
          serviceCharge: totals.serviceCharge,
          taxAmount: totals.taxAmount,
          total: totals.total,
          orderItems: {
            create: orderItems,
          },
        },
        include: { orderItems: true },
      });
    });

    return NextResponse.json(
      {
        message: "Pesanan berhasil dibuat",
        data: {
          id: order.id.toString(),
          tableNumber: order.tableNumber,
          status: order.status,
          paymentMethod: order.paymentMethod,
          subtotal: Number(order.subtotal),
          serviceCharge: Number(order.serviceCharge),
          taxAmount: Number(order.taxAmount),
          total: Number(order.total),
          createdAt: order.createdAt.toISOString(),
          cashierName: authorization.user.name,
          items: order.orderItems.map((item) => ({
            id: item.id.toString(),
            menuId: item.menuId.toString(),
            menuName: item.menuNameSnapshot,
            quantity: item.quantity,
            unitPrice: Number(item.unitPriceSnapshot),
            subtotal: Number(item.subtotal),
            unitHpp: Number(item.unitHppSnapshot),
          })),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "";

    if (error instanceof InsufficientOrderStockError) {
      return NextResponse.json(
        {
          message: `Stok ${error.ingredientName} tidak cukup untuk pesanan gabungan menu ${error.menuNames.join(", ")}`,
        },
        { status: 409 }
      );
    }

    if (message.startsWith("MENU_TIDAK_TERSEDIA")) {
      return NextResponse.json(
        { message: "Menu tidak tersedia atau sudah tidak aktif" },
        { status: 409 }
      );
    }

    console.error("POST ORDER ERROR:", error);
    return NextResponse.json(
      { message: "Gagal membuat pesanan" },
      { status: 500 }
    );
  }
}
