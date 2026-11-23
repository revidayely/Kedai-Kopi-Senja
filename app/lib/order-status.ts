export type OrderStatus = "baru" | "diproses" | "selesai" | "dibatalkan";

const STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  baru: ["diproses", "dibatalkan"],
  diproses: ["selesai"],
  selesai: [],
  dibatalkan: [],
};

export function canTransitionOrderStatus(
  current: OrderStatus,
  next: OrderStatus
) {
  return STATUS_TRANSITIONS[current].includes(next);
}
