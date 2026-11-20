export const SERVICE_RATE = 0.05;
export const TAX_RATE = 0.1;

function roundCurrency(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function calculateOrderTotals(subtotal: number) {
  const roundedSubtotal = roundCurrency(subtotal);
  const serviceCharge = roundCurrency(roundedSubtotal * SERVICE_RATE);
  const taxAmount = roundCurrency((roundedSubtotal + serviceCharge) * TAX_RATE);

  return {
    subtotal: roundedSubtotal,
    serviceCharge,
    taxAmount,
    total: roundCurrency(roundedSubtotal + serviceCharge + taxAmount),
  };
}
