import { createHash } from "node:crypto";

type OrderRequestFingerprintInput = {
  tableNumber: string;
  paymentMethod: string;
  items: Array<{ menuId: string; quantity: number }>;
};

export function createOrderRequestFingerprint({
  tableNumber,
  paymentMethod,
  items,
}: OrderRequestFingerprintInput) {
  const normalizedItems = items
    .map(({ menuId, quantity }) => ({ menuId, quantity }))
    .sort((left, right) =>
      left.menuId.localeCompare(right.menuId) || left.quantity - right.quantity
    );
  const canonicalRequest = JSON.stringify({
    tableNumber: tableNumber.trim(),
    paymentMethod,
    items: normalizedItems,
  });

  return createHash("sha256").update(canonicalRequest).digest("hex");
}
