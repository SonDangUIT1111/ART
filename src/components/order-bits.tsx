import Link from "next/link";
import {
  STATUS_LABEL,
  STATUS_PILL,
  TYPE_DOT,
  TYPE_LABEL,
  describeSignboard,
  formatShortDate,
  formatSize,
  type OrderStatus,
} from "@/lib/orders";
import type { OrderType } from "@/lib/pricing";
import { formatVnd } from "@/lib/money";

/** Type name with its identity square, e.g. ■ Bảng hiệu. */
export function TypeLabel({ type, className = "" }: { type: OrderType; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-zinc-700 ${className}`}>
      <span aria-hidden="true" className={`size-2 flex-none rounded-[2px] ${TYPE_DOT[type]}`} />
      {TYPE_LABEL[type]}
    </span>
  );
}

function Pill({ tone, dot, children }: { tone: string; dot: string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex h-6 flex-none items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${tone}`}>
      <span aria-hidden="true" className={`size-1.5 rounded-full ${dot}`} />
      {children}
    </span>
  );
}

export function StatusPill({ status }: { status: OrderStatus }) {
  const [tone, dot] = STATUS_PILL[status];
  return (
    <Pill tone={tone} dot={dot}>
      {STATUS_LABEL[status]}
    </Pill>
  );
}

/** Status, but a delivered order that is still owed money is flagged in red. */
export function OrderStatusPill({ status, balance }: { status: OrderStatus; balance: number }) {
  if (status === "DELIVERED" && balance > 0) {
    return (
      <Pill tone="bg-debt-soft text-debt" dot="bg-debt">
        Đã giao · còn nợ
      </Pill>
    );
  }
  return <StatusPill status={status} />;
}

export function BalanceText({ status, balance }: { status: OrderStatus; balance: number }) {
  if (balance > 0) return <b className="num font-semibold text-debt">{formatVnd(balance)}</b>;
  if (status === "CANCELLED") return <span className="text-muted">—</span>;
  return <span className="text-paid">Đã trả đủ</span>;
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

function orderDetails(order: OrderCardData) {
  return [order.type === "SIGNBOARD" ? describeSignboard(order.options) : null, formatSize(order)]
    .filter(Boolean)
    .join(" · ");
}

/** Phone layout: one compact card per order. */
export function OrderCard({ order }: { order: OrderCardData }) {
  return (
    <Link
      href={`/orders/${order.id}`}
      className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface p-4 hover:border-zinc-300"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-sm">
          <b className="font-semibold">{order.code}</b>
          <TypeLabel type={order.type} className="text-[13px]" />
        </span>
        <OrderStatusPill status={order.status} balance={order.balance} />
      </div>
      <div className="flex flex-col gap-0.5 leading-snug">
        <b className="text-base font-semibold">{order.customer.name}</b>
        <span className="text-[13px] text-muted">{orderDetails(order)}</span>
        {order.note && <span className="truncate text-[13px] text-muted">{order.note}</span>}
      </div>
      <div className="num flex items-end justify-between gap-2 border-t border-line-soft pt-2 text-sm">
        <span className="text-muted">
          {order.dueDate && order.status !== "DELIVERED" && order.status !== "CANCELLED"
            ? `Hẹn giao ${formatShortDate(order.dueDate)} · `
            : ""}
          <b className="font-semibold text-ink">{formatVnd(order.total)}</b>
        </span>
        <BalanceText status={order.status} balance={order.balance} />
      </div>
    </Link>
  );
}

/** Desktop layout: a table. Phones get the cards instead. */
export function OrderTable({
  orders,
  showDue = true,
  compact = false,
}: {
  orders: OrderCardData[];
  showDue?: boolean;
  /** Narrow spots (dashboard): drop the spec and total columns. */
  compact?: boolean;
}) {
  const th = "px-4 py-2.5 text-left text-xs font-medium whitespace-nowrap text-muted";
  const td = "px-4 py-3 whitespace-nowrap";
  return (
    <div className="overflow-x-auto">
      <table className={`num w-full border-separate border-spacing-0 text-sm ${compact ? "min-w-[520px]" : "min-w-[720px]"}`}>
        <thead className="bg-zinc-50">
          <tr className="[&>th]:border-b [&>th]:border-line">
            <th scope="col" className={th}>Mã đơn</th>
            <th scope="col" className={th}>Khách hàng</th>
            <th scope="col" className={th}>Loại</th>
            {!compact && <th scope="col" className={th}>Quy cách</th>}
            {showDue && <th scope="col" className={th}>Hẹn giao</th>}
            <th scope="col" className={th}>Trạng thái</th>
            {!compact && <th scope="col" className={`${th} text-right`}>Tổng</th>}
            <th scope="col" className={`${th} text-right`}>Còn nợ</th>
          </tr>
        </thead>
        <tbody className="[&>tr:last-child>*]:border-b-0">
          {orders.map((o) => (
            <tr key={o.id} className="hover:bg-zinc-50 [&>*]:border-b [&>*]:border-line-soft">
              <td className={td}>
                <Link href={`/orders/${o.id}`} className="font-semibold text-accent hover:text-accent-strong">
                  {o.code}
                </Link>
              </td>
              <td className={`${td} font-medium`}>{o.customer.name}</td>
              <td className={td}>
                <TypeLabel type={o.type} />
              </td>
              {!compact && (
                <td className={`${td} max-w-64 truncate text-muted`} title={orderDetails(o)}>
                  {orderDetails(o)}
                </td>
              )}
              {showDue && (
                <td className={`${td} text-muted`}>{o.dueDate ? formatShortDate(o.dueDate) : "—"}</td>
              )}
              <td className={td}>
                <OrderStatusPill status={o.status} balance={o.balance} />
              </td>
              {!compact && <td className={`${td} text-right font-medium`}>{formatVnd(o.total)}</td>}
              <td className={`${td} text-right`}>
                <BalanceText status={o.status} balance={o.balance} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Cards on phones, a table on desktop. */
export function OrderList({
  orders,
  showDue,
  compact,
}: {
  orders: OrderCardData[];
  showDue?: boolean;
  compact?: boolean;
}) {
  return (
    <>
      <div className="flex flex-col gap-2.5 md:hidden">
        {orders.map((o) => (
          <OrderCard key={o.id} order={o} />
        ))}
      </div>
      <div className="hidden overflow-hidden rounded-xl border border-line md:block">
        <OrderTable orders={orders} showDue={showDue} compact={compact} />
      </div>
    </>
  );
}
