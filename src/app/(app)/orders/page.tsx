import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { OrderCard } from "@/components/order-bits";
import {
  ORDER_STATUSES,
  STATUS_LABEL,
  TYPE_LABEL,
  TYPE_ORDER,
  type OrderStatus,
} from "@/lib/orders";
import { ORDER_TYPES, type OrderType } from "@/lib/pricing";
import { countOrdersByStatus, listOrders } from "@/server/orders";

export const metadata: Metadata = { title: "Đơn hàng" };

type Filters = { type?: OrderType; status: OrderStatus; q?: string };

function parseFilters(sp: Record<string, string | string[] | undefined>): Filters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const type = one(sp.type);
  const status = one(sp.status);
  return {
    type: ORDER_TYPES.includes(type as OrderType) ? (type as OrderType) : undefined,
    status: ORDER_STATUSES.includes(status as OrderStatus)
      ? (status as OrderStatus)
      : "IN_PROGRESS",
    q: one(sp.q)?.trim() || undefined,
  };
}

function href(f: Filters) {
  const p = new URLSearchParams();
  if (f.type) p.set("type", f.type);
  if (f.status !== "IN_PROGRESS") p.set("status", f.status);
  if (f.q) p.set("q", f.q);
  const s = p.toString();
  return s ? `/orders?${s}` : "/orders";
}

export default function OrdersPage({ searchParams }: PageProps<"/orders">) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Đơn hàng</h1>
        <Link
          href="/orders/new"
          className="flex h-11 items-center gap-1.5 rounded-xl bg-accent px-4 font-bold text-white hover:bg-accent-strong"
        >
          <span aria-hidden="true" className="text-lg leading-none">+</span> Tạo đơn
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrdersContent({
  searchParams,
}: {
  searchParams: PageProps<"/orders">["searchParams"];
}) {
  const filters = parseFilters(await searchParams);
  const [orders, counts] = await Promise.all([
    // A search looks across every status, so delivered orders can be found too.
    listOrders({ ...filters, status: filters.q ? undefined : filters.status }),
    countOrdersByStatus({ type: filters.type }),
  ]);

  return (
    <>
      <form action="/orders" className="flex gap-2" role="search">
        {filters.type && <input type="hidden" name="type" value={filters.type} />}
        {filters.status !== "IN_PROGRESS" && (
          <input type="hidden" name="status" value={filters.status} />
        )}
        <label className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-accent">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            name="q"
            defaultValue={filters.q}
            placeholder="Tên khách, số điện thoại, mã đơn"
            aria-label="Tìm đơn"
            className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none"
          />
        </label>
        <button className="h-11 rounded-xl bg-ink px-4 text-sm font-semibold text-white">Tìm</button>
      </form>

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {[undefined, ...TYPE_ORDER].map((type) => {
          const active = filters.type === type;
          return (
            <Link
              key={type ?? "all"}
              href={href({ ...filters, type })}
              aria-current={active ? "true" : undefined}
              className={`flex h-9 flex-none items-center rounded-full px-4 text-sm ${
                active
                  ? "bg-ink font-semibold text-white"
                  : "border border-gray-300 bg-surface font-medium"
              }`}
            >
              {type ? TYPE_LABEL[type] : "Tất cả"}
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-4 rounded-xl bg-gray-200/70 p-1">
        {ORDER_STATUSES.map((status) => {
          const active = !filters.q && filters.status === status;
          const n = counts[status] ?? 0;
          return (
            <Link
              key={status}
              href={href({ ...filters, status, q: undefined })}
              aria-current={active ? "true" : undefined}
              className={`flex h-9 items-center justify-center rounded-lg text-[13px] sm:text-sm ${
                active ? "bg-surface font-bold shadow-sm" : "font-medium text-muted"
              }`}
            >
              {STATUS_LABEL[status]}
              {n > 0 && status !== "CANCELLED" ? ` · ${n}` : ""}
            </Link>
          );
        })}
      </div>

      {filters.q && (
        <p className="text-sm text-muted">
          {orders.length} kết quả cho “{filters.q}” trong mọi trạng thái ·{" "}
          <Link href={href({ ...filters, q: undefined })} className="font-semibold text-accent">
            Xoá tìm kiếm
          </Link>
        </p>
      )}

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-muted">
          {filters.q ? `Không có đơn nào khớp “${filters.q}”.` : "Chưa có đơn nào ở mục này."}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} />
          ))}
        </div>
      )}
    </>
  );
}
