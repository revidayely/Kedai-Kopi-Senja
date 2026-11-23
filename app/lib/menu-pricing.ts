export type MenuPricingRecipe = {
  quantity: number;
  costPerUnit: number;
};

export type MenuPricing = {
  isValid: boolean;
  hpp: number | null;
  grossProfit: number | null;
  marginPercent: number | null;
};

function roundCurrency(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateProfitMetrics(revenue: number, cost: number) {
  const grossProfit = roundCurrency(revenue - cost);

  return {
    grossProfit,
    marginPercent: revenue > 0
      ? Math.round((grossProfit / revenue) * 10000) / 100
      : 0,
  };
}

export function calculateMenuPricing(
  price: number,
  recipes: MenuPricingRecipe[]
): MenuPricing {
  if (
    !Number.isFinite(price) ||
    price <= 0 ||
    recipes.length === 0 ||
    recipes.some((recipe) =>
      !Number.isFinite(recipe.quantity) ||
      recipe.quantity <= 0 ||
      !Number.isFinite(recipe.costPerUnit) ||
      recipe.costPerUnit < 0
    )
  ) {
    return {
      isValid: false,
      hpp: null,
      grossProfit: null,
      marginPercent: null,
    };
  }

  const rawHpp = recipes.reduce(
    (total, recipe) => total + recipe.quantity * recipe.costPerUnit,
    0
  );
  if (!Number.isFinite(rawHpp)) {
    return {
      isValid: false,
      hpp: null,
      grossProfit: null,
      marginPercent: null,
    };
  }

  const hpp = roundCurrency(rawHpp);
  const metrics = calculateProfitMetrics(price, hpp);

  return {
    isValid: true,
    hpp,
    ...metrics,
  };
}
