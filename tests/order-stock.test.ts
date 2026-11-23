import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregateIngredientRequirements,
  getOrderStockToReturn,
} from "../app/lib/order-stock";
import {
  getAvailableMenuQuantity,
  getMenuAvailabilityStatus,
  hasOrderableRecipe,
} from "../app/lib/menu-availability";
import { createOrderRequestFingerprint } from "../app/lib/order-idempotency";
import { canTransitionOrderStatus } from "../app/lib/order-status";
import {
  calculateMenuPricing,
  calculateProfitMetrics,
} from "../app/lib/menu-pricing";

test("aggregates ingredient needs across different menu items", () => {
  const requirements = aggregateIngredientRequirements([
    {
      ingredientId: "1",
      ingredientName: "Susu",
      menuName: "Latte",
      quantityPerPortion: 120,
      menuQuantity: 2,
    },
    {
      ingredientId: "1",
      ingredientName: "Susu",
      menuName: "Kopi Susu",
      quantityPerPortion: 80,
      menuQuantity: 1,
    },
    {
      ingredientId: "2",
      ingredientName: "Kopi",
      menuName: "Latte",
      quantityPerPortion: 18.125,
      menuQuantity: 2,
    },
  ]);

  assert.deepEqual(requirements, [
    {
      ingredientId: "1",
      ingredientName: "Susu",
      requiredQuantity: 320,
      menuNames: ["Latte", "Kopi Susu"],
    },
    {
      ingredientId: "2",
      ingredientName: "Kopi",
      requiredQuantity: 36.25,
      menuNames: ["Latte"],
    },
  ]);
  assert.ok(120 * 2 <= 300);
  assert.ok(80 <= 300);
  assert.ok(requirements[0].requiredQuantity > 300);
});

test("available menu quantity uses the limiting recipe ingredient", () => {
  assert.equal(
    getAvailableMenuQuantity([
      { quantityPerPortion: 120, ingredientStock: 320 },
      { quantityPerPortion: 18, ingredientStock: 35 },
    ]),
    1
  );
  assert.equal(
    getAvailableMenuQuantity([{ quantityPerPortion: 20, ingredientStock: 0 }]),
    0
  );
  assert.equal(getAvailableMenuQuantity([]), 0);
  assert.equal(
    getAvailableMenuQuantity([
      { quantityPerPortion: 10, ingredientStock: Number.POSITIVE_INFINITY },
    ]),
    0
  );
});

test("reports active menus with no available portions as sold out", () => {
  assert.equal(getMenuAvailabilityStatus(true, 0), "Habis");
  assert.equal(getMenuAvailabilityStatus(true, 2), "Aktif");
  assert.equal(getMenuAvailabilityStatus(false, 0), "Nonaktif");
});

test("menus without a valid recipe are not orderable", () => {
  assert.equal(hasOrderableRecipe([]), false);
  assert.equal(hasOrderableRecipe([0]), false);
  assert.equal(hasOrderableRecipe([-1]), false);
  assert.equal(hasOrderableRecipe([10, 5]), true);
});

test("menu availability becomes sold out when any recipe ingredient runs out", () => {
  const recipes = [
    { quantityPerPortion: 10, ingredientStock: 100 },
    { quantityPerPortion: 25, ingredientStock: 0 },
  ];

  assert.equal(getAvailableMenuQuantity(recipes), 0);
  assert.equal(getMenuAvailabilityStatus(true, getAvailableMenuQuantity(recipes)), "Habis");
});

test("returns only stock not already restored for an order", () => {
  assert.deepEqual(
    getOrderStockToReturn([
      { ingredientId: "1", ingredientName: "Susu", type: "out", quantity: 300 },
      { ingredientId: "1", ingredientName: "Susu", type: "out", quantity: 20 },
      { ingredientId: "1", ingredientName: "Susu", type: "return", quantity: 100 },
      { ingredientId: "2", ingredientName: "Kopi", type: "out", quantity: 15 },
    ]),
    [
      { ingredientId: "1", ingredientName: "Susu", quantity: 220 },
      { ingredientId: "2", ingredientName: "Kopi", quantity: 15 },
    ]
  );
});

test("order status transitions match the cashier flow", () => {
  assert.equal(canTransitionOrderStatus("baru", "diproses"), true);
  assert.equal(canTransitionOrderStatus("baru", "dibatalkan"), true);
  assert.equal(canTransitionOrderStatus("diproses", "selesai"), true);
  assert.equal(canTransitionOrderStatus("baru", "selesai"), false);
  assert.equal(canTransitionOrderStatus("selesai", "dibatalkan"), false);
  assert.equal(canTransitionOrderStatus("dibatalkan", "diproses"), false);
});

test("menu HPP sums recipe quantities times normalized ingredient unit costs", () => {
  assert.deepEqual(
    calculateMenuPricing(25000, [
      { quantity: 10, costPerUnit: 2.5 },
      { quantity: 100, costPerUnit: 0.15 },
      { quantity: 1, costPerUnit: 500 },
    ]),
    {
      isValid: true,
      hpp: 540,
      grossProfit: 24460,
      marginPercent: 97.84,
    }
  );
});

test("menu pricing rounds HPP before calculating gross profit and margin", () => {
  assert.deepEqual(
    calculateMenuPricing(10, [
      { quantity: 1, costPerUnit: 2.345 },
      { quantity: 1, costPerUnit: 1.005 },
    ]),
    {
      isValid: true,
      hpp: 3.35,
      grossProfit: 6.65,
      marginPercent: 66.5,
    }
  );
});

test("menus without valid recipe costs do not report a misleading full margin", () => {
  for (const recipes of [
    [],
    [{ quantity: 0, costPerUnit: 2 }],
    [{ quantity: 1, costPerUnit: -2 }],
    [{ quantity: 1, costPerUnit: Number.NaN }],
  ]) {
    assert.deepEqual(calculateMenuPricing(100, recipes), {
      isValid: false,
      hpp: null,
      grossProfit: null,
      marginPercent: null,
    });
  }
});

test("profit metrics support loss-making menus and zero revenue", () => {
  assert.deepEqual(calculateProfitMetrics(100, 125), {
    grossProfit: -25,
    marginPercent: -25,
  });
  assert.deepEqual(calculateProfitMetrics(0, 25), {
    grossProfit: -25,
    marginPercent: 0,
  });
});

test("order idempotency fingerprint is stable when item order changes", () => {
  const original = createOrderRequestFingerprint({
    tableNumber: " 1 ",
    paymentMethod: "cash",
    items: [
      { menuId: "20", quantity: 1 },
      { menuId: "10", quantity: 2 },
    ],
  });
  const reordered = createOrderRequestFingerprint({
    tableNumber: "1",
    paymentMethod: "cash",
    items: [
      { menuId: "10", quantity: 2 },
      { menuId: "20", quantity: 1 },
    ],
  });

  assert.equal(original, reordered);
});

test("order idempotency fingerprint changes when order contents change", () => {
  const original = createOrderRequestFingerprint({
    tableNumber: "1",
    paymentMethod: "cash",
    items: [{ menuId: "10", quantity: 1 }],
  });
  const changedQuantity = createOrderRequestFingerprint({
    tableNumber: "1",
    paymentMethod: "cash",
    items: [{ menuId: "10", quantity: 2 }],
  });

  assert.notEqual(original, changedQuantity);
});
