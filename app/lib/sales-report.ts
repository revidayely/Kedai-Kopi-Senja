import "server-only";

import { prisma } from "@/app/lib/prisma";

const JAKARTA_OFFSET = "+07:00";

export type SalesDateRange = {
  startDate: string;
  endDate: string;
  start: Date;
  endExclusive: Date;
};

export function getDefaultSalesDates(date = new Date()) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
  }).format(date);

  return {
    startDate: `${today.slice(0, 7)}-01`,
    endDate: today,
  };
}

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function parseSalesDateRange(
  startDate: unknown,
  endDate: unknown
): SalesDateRange | null {
  if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) {
    return null;
  }

  const start = new Date(`${startDate}T00:00:00${JAKARTA_OFFSET}`);
  const end = new Date(`${endDate}T00:00:00${JAKARTA_OFFSET}`);

  return {
    startDate,
    endDate,
    start,
    endExclusive: new Date(end.getTime() + 24 * 60 * 60 * 1000),
  };
}

export async function getSalesReport(range: SalesDateRange) {
  const [orders, lowStockIngredients] = await Promise.all([
    prisma.order.findMany({
      where: {
        createdAt: {
          gte: range.start,
          lt: range.endExclusive,
        },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        tableNumber: true,
        status: true,
        paymentMethod: true,
        subtotal: true,
        serviceCharge: true,
        taxAmount: true,
        total: true,
        createdAt: true,
        user: { select: { name: true } },
        orderItems: {
          select: {
            menuId: true,
            menuNameSnapshot: true,
            quantity: true,
            unitPriceSnapshot: true,
            unitHppSnapshot: true,
            subtotal: true,
          },
        },
      },
    }),
    prisma.ingredient.findMany({
      where: { stock: { lte: prisma.ingredient.fields.minimumStock } },
      orderBy: { stock: "asc" },
      select: {
        id: true,
        name: true,
        unit: true,
        stock: true,
        minimumStock: true,
      },
    }),
  ]);

  const nonCancelledOrders = orders.filter((order) => order.status !== "dibatalkan");
  const menuSales = new Map<string, {
    menuId: string;
    menuName: string;
    quantity: number;
    revenue: number;
    hpp: number;
  }>();

  for (const order of nonCancelledOrders) {
    for (const item of order.orderItems) {
      const menuId = item.menuId.toString();
      const key = `${menuId}:${item.menuNameSnapshot}`;
      const existing = menuSales.get(key) ?? {
        menuId,
        menuName: item.menuNameSnapshot,
        quantity: 0,
        revenue: 0,
        hpp: 0,
      };

      existing.quantity += item.quantity;
      existing.revenue += Number(item.subtotal);
      existing.hpp += Number(item.unitHppSnapshot) * item.quantity;
      menuSales.set(key, existing);
    }
  }

  const menuSalesReport = [...menuSales.values()]
    .map((item) => {
      const revenue = Math.round((item.revenue + Number.EPSILON) * 100) / 100;
      const hpp = Math.round((item.hpp + Number.EPSILON) * 100) / 100;
      const grossProfit = Math.round((revenue - hpp + Number.EPSILON) * 100) / 100;

      return {
        ...item,
        revenue,
        hpp,
        grossProfit,
        marginPercent: revenue > 0 ? Math.round((grossProfit / revenue) * 10000) / 100 : 0,
      };
    })
    .sort((left, right) => right.revenue - left.revenue);

  return {
    orders: orders.map((order) => ({
      id: order.id.toString(),
      tableNumber: order.tableNumber,
      status: order.status,
      paymentMethod: order.paymentMethod,
      subtotal: Number(order.subtotal),
      serviceCharge: Number(order.serviceCharge),
      taxAmount: Number(order.taxAmount),
      total: Number(order.total),
      createdAt: order.createdAt,
      cashierName: order.user.name,
      items: order.orderItems.map((item) => ({
        menuId: item.menuId.toString(),
        menuName: item.menuNameSnapshot,
        quantity: item.quantity,
        unitPrice: Number(item.unitPriceSnapshot),
        unitHpp: Number(item.unitHppSnapshot),
        subtotal: Number(item.subtotal),
      })),
    })),
    menuSales: menuSalesReport,
    lowStockIngredients: lowStockIngredients.map((ingredient) => ({
      id: ingredient.id.toString(),
      name: ingredient.name,
      unit: ingredient.unit,
      stock: Number(ingredient.stock),
      minimumStock: Number(ingredient.minimumStock),
    })),
    summary: {
      orderCount: nonCancelledOrders.length,
      completedCount: orders.filter((order) => order.status === "selesai").length,
      cancelledCount: orders.filter((order) => order.status === "dibatalkan").length,
      subtotal: nonCancelledOrders.reduce((sum, order) => sum + Number(order.subtotal), 0),
      serviceCharge: nonCancelledOrders.reduce((sum, order) => sum + Number(order.serviceCharge), 0),
      taxAmount: nonCancelledOrders.reduce((sum, order) => sum + Number(order.taxAmount), 0),
      revenue: nonCancelledOrders.reduce((sum, order) => sum + Number(order.total), 0),
      grossProfit: menuSalesReport.reduce((sum, item) => sum + item.grossProfit, 0),
    },
  };
}
