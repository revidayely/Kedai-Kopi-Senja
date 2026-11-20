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
