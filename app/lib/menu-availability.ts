export type MenuRecipeStock = {
  quantityPerPortion: number;
  ingredientStock: number;
};

export function getAvailableMenuQuantity(recipes: MenuRecipeStock[]) {
  if (recipes.length === 0) return 0;

  return Math.max(
    0,
    Math.floor(
      Math.min(
        ...recipes.map(({ quantityPerPortion, ingredientStock }) =>
          quantityPerPortion > 0 ? ingredientStock / quantityPerPortion : 0
        )
      )
    )
  );
}

export function getMenuAvailabilityStatus(
  isActive: boolean,
  availableQuantity: number
) {
  if (!isActive) return "Nonaktif";
  return availableQuantity <= 0 ? "Habis" : "Aktif";
}
