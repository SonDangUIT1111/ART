import Link from "next/link";
import {
  STATUS_BADGE,
  STATUS_LABEL,
  TYPE_BADGE,
  TYPE_LABEL,
  describeSignboard,
  formatShortDate,
  formatSize,
  type OrderStatus,
} from "@/lib/orders";
import type { OrderType } from "@/lib/pricing";
import { formatVnd } from "@/lib/money";

export function TypeBadge({ type, code }: { type: OrderType; code?: string }) {
  return (
    <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase ${TYPE_BADGE[type]}`}>
      {TYPE_LABEL[type]}
      {code ? ` · ${code}` : ""}
    </span>
  );
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span className={`rounded-full px-2 py-1 text-xs font-semibold ${STATUS_BADGE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}

export type OrderCardData = {
  id: string;
  code: string;
  type: OrderType;
  status: OrderStatus;
  widthCm: number | null;
  heightCm: number | null;
  quantity: number;
  options: unknown;
  note: string | null;
  total: number;
  balance: number;
  dueDate: Date | null;
  customer: { name: string };
};

export function OrderCard({ order }: { order: OrderCardData }) {
  const details = [
    order.type === "SIGNBOARD" ? describeSignboard(order.options) : null,
    formatSize(order),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/orders/${order.id}`}
      className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface p-4 hover:border-gray-300"
    >
      <div className="flex items-center justify-between gap-2">
        <TypeBadge type={order.type} code={order.code} />
        {order.status === "IN_PROGRESS" ? (
          order.dueDate && (
            <span className="text-xs text-muted">Hẹn giao {formatShortDate(order.dueDate)}</span>
          )
        ) : order.status === "DELIVERED" && order.balance > 0 ? (
          <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-semibold text-debt">
            Đã giao · còn nợ
          </span>
        ) : (
          <StatusBadge status={order.status} />
        )}
      </div>
      <div className="flex flex-col gap-0.5">
        <b className="text-base">{order.customer.name}</b>
        <span className="text-sm text-muted">{details}</span>
        {order.note && <span className="truncate text-sm text-muted">{order.note}</span>}
      </div>
      <div className="flex items-end justify-between border-t border-dashed border-line pt-2.5">
        <div className="flex flex-col">
          <span className="text-xs text-muted">Tổng</span>
          <b>{formatVnd(order.total)}</b>
        </div>
        <div className="flex flex-col items-end">
          <span className="text-xs text-muted">Còn nợ</span>
          {order.balance > 0 ? (
            <b className="text-debt">{formatVnd(order.balance)}</b>
          ) : (
            <b className="text-paid">{order.status === "CANCELLED" ? "—" : "Đã trả đủ"}</b>
          )}
        </div>
      </div>
    </Link>
  );
}
