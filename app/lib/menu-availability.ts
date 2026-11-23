export type MenuRecipeStock = {
  quantityPerPortion: number;
  ingredientStock: number;
};

export function hasOrderableRecipe(recipeQuantities: number[]) {
  return recipeQuantities.length > 0 &&
    recipeQuantities.every((quantity) => Number.isFinite(quantity) && quantity > 0);
}

export function getAvailableMenuQuantity(recipes: MenuRecipeStock[]) {
  if (!hasOrderableRecipe(recipes.map(({ quantityPerPortion }) => quantityPerPortion))) {
    return 0;
  }

  const portions = Math.min(
    ...recipes.map(({ quantityPerPortion, ingredientStock }) =>
      Number.isFinite(ingredientStock) && ingredientStock >= 0
        ? ingredientStock / quantityPerPortion
        : 0
    )
  );

  return Number.isFinite(portions) ? Math.max(0, Math.floor(portions)) : 0;
}

export function getMenuAvailabilityStatus(
  isActive: boolean,
  availableQuantity: number
) {
  if (!isActive) return "Nonaktif";
  return availableQuantity <= 0 ? "Habis" : "Aktif";
}
