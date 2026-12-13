/**
 * Client-safe order helpers: labels, status flow, formatting.
 * No database access here.
 */
import type { OrderType } from "./pricing";

export const ORDER_STATUSES = [
  "IN_PROGRESS",
  "DONE",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const TYPE_LABEL: Record<OrderType, string> = {
  SIGNBOARD: "Bảng hiệu",
  BANNER: "Băng rôn",
  DECAL: "Decal",
  OTHER: "Khác",
};

/** Display order for type filters and the new-order picker. */
export const TYPE_ORDER: OrderType[] = ["SIGNBOARD", "BANNER", "DECAL", "OTHER"];

export const TYPE_BADGE: Record<OrderType, string> = {
  SIGNBOARD: "bg-accent-soft text-accent-strong",
  BANNER: "bg-status-delivered-bg text-status-delivered",
  DECAL: "bg-status-done-bg text-status-done",
  OTHER: "bg-gray-200 text-gray-700",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  IN_PROGRESS: "Đang làm",
  DONE: "Đã xong",
  DELIVERED: "Đã giao",
  CANCELLED: "Đã huỷ",
};

export const STATUS_BADGE: Record<OrderStatus, string> = {
  IN_PROGRESS: "bg-status-progress-bg text-status-progress",
  DONE: "bg-status-done-bg text-status-done",
  DELIVERED: "bg-status-delivered-bg text-status-delivered",
  CANCELLED: "bg-gray-200 text-gray-700",
};

/** The production steps shown in the stepper, in order. */
export const STATUS_STEPS: OrderStatus[] = ["IN_PROGRESS", "DONE", "DELIVERED"];

/**
 * Allowed status changes. Steps can go forward or one step back (to fix a
 * mis-tap); an order can be cancelled until delivered, and a cancelled
 * order can be reopened.
 */
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  IN_PROGRESS: ["DONE", "CANCELLED"],
  DONE: ["DELIVERED", "IN_PROGRESS", "CANCELLED"],
  DELIVERED: ["DONE"],
  CANCELLED: ["IN_PROGRESS"],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function nextStep(status: OrderStatus): OrderStatus | null {
  if (status === "IN_PROGRESS") return "DONE";
  if (status === "DONE") return "DELIVERED";
  return null;
}

/** 300 → "3", 80 → "0,8" */
export function cmToMetres(cm: number): string {
  return String(cm / 100).replace(".", ",");
}

export function formatSize(order: {
  widthCm: number | null;
  heightCm: number | null;
  quantity: number;
}): string {
  if (order.widthCm == null || order.heightCm == null) {
    return `${order.quantity} cái`;
  }
  const size = `${cmToMetres(order.widthCm)} × ${cmToMetres(order.heightCm)} m`;
  return order.quantity > 1 ? `${size} × ${order.quantity}` : size;
}

export function describeSignboard(options: unknown): string | null {
  if (!options || typeof options !== "object") return null;
  const o = options as Record<string, unknown>;
  const parts = [
    o.material === "BAT" ? "Bạt" : "Tole",
    o.faces === 2 ? "2 mặt" : "1 mặt",
  ];
  if (o.material === "TOLE" && o.faces === 2) parts.push(`${o.toleLayers ?? 1} lớp`);
  if (o.hasFooter) parts.push("chân bảng");
  if (o.hasDelivery) parts.push("giao hàng");
  return parts.join(" · ");
}

export function normalizePhone(raw: string): string {
  return raw.replace(/[\s.-]/g, "");
}

const dateFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

/** → "13/12" */
export function formatShortDate(d: Date): string {
  return dateFmt.format(d);
}
