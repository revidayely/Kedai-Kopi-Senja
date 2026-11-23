export type MenuIngredientRequirement = {
  ingredientId: string;
  ingredientName: string;
  menuName: string;
  quantityPerPortion: number;
  menuQuantity: number;
};

export type AggregatedIngredientRequirement = {
  ingredientId: string;
  ingredientName: string;
  requiredQuantity: number;
  menuNames: string[];
};

export type OrderStockMovement = {
  ingredientId: string;
  ingredientName: string;
  type: "out" | "return";
  quantity: number;
};

export type OrderStockReturn = {
  ingredientId: string;
  ingredientName: string;
  quantity: number;
};

export function aggregateIngredientRequirements(
  requirements: MenuIngredientRequirement[]
): AggregatedIngredientRequirement[] {
  const aggregated = new Map<string, {
    ingredientName: string;
    requiredQuantity: number;
    menuNames: Set<string>;
  }>();

  for (const requirement of requirements) {
    const requiredQuantity =
      requirement.quantityPerPortion * requirement.menuQuantity;
    const existing = aggregated.get(requirement.ingredientId) ?? {
      ingredientName: requirement.ingredientName,
      requiredQuantity: 0,
      menuNames: new Set<string>(),
    };

    existing.requiredQuantity =
      Math.round((existing.requiredQuantity + requiredQuantity + Number.EPSILON) * 1000) / 1000;
    existing.menuNames.add(requirement.menuName);
    aggregated.set(requirement.ingredientId, existing);
  }

  return [...aggregated].map(([ingredientId, requirement]) => ({
    ingredientId,
    ingredientName: requirement.ingredientName,
    requiredQuantity: requirement.requiredQuantity,
    menuNames: [...requirement.menuNames],
  }));
}

export function getOrderStockToReturn(
  movements: OrderStockMovement[]
): OrderStockReturn[] {
  const byIngredient = new Map<string, {
    ingredientName: string;
    outgoing: number;
    returned: number;
  }>();

  for (const movement of movements) {
    if (!Number.isFinite(movement.quantity) || movement.quantity <= 0) {
      throw new Error("INVALID_ORDER_STOCK_MOVEMENT");
    }

    const current = byIngredient.get(movement.ingredientId) ?? {
      ingredientName: movement.ingredientName,
      outgoing: 0,
      returned: 0,
    };
    const key = movement.type === "out" ? "outgoing" : "returned";
    current[key] =
      Math.round((current[key] + movement.quantity + Number.EPSILON) * 1000) / 1000;
    byIngredient.set(movement.ingredientId, current);
  }

  return [...byIngredient.entries()].flatMap(([ingredientId, movement]) => {
    const remaining = Math.round(
      (movement.outgoing - movement.returned + Number.EPSILON) * 1000
    ) / 1000;

    if (remaining < 0) {
      throw new Error("ORDER_STOCK_RETURN_EXCEEDS_USAGE");
    }

    return remaining > 0
      ? [{
          ingredientId,
          ingredientName: movement.ingredientName,
          quantity: remaining,
        }]
      : [];
  });
}
