import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { OrderList } from "@/components/order-bits";
import { Fab, PageHeader, PlusIcon, ui } from "@/components/ui";
import {
  ORDER_STATUSES,
  STATUS_LABEL,
  TYPE_LABEL,
  TYPE_ORDER,
  type OrderStatus,
} from "@/lib/orders";
import { ORDER_TYPES, type OrderType } from "@/lib/pricing";
import { countOrdersByStatus, listOrders } from "@/server/orders";
import { PageSkeleton } from "@/components/states";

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
    <div className="flex flex-col gap-4 md:gap-5">
      <PageHeader
        title="Đơn hàng"
        actions={
          <Link href="/orders/new" className={`${ui.btnPrimary} max-md:hidden`}>
            <PlusIcon /> Tạo đơn
          </Link>
        }
      />
      <Suspense fallback={<PageSkeleton variant="list" />}>
        <OrdersContent searchParams={searchParams} />
      </Suspense>
      <Fab href="/orders/new" label="Tạo đơn" />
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
      <nav aria-label="Trạng thái" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex min-w-max gap-1 border-b border-line">
          {ORDER_STATUSES.map((status) => {
            const active = !filters.q && filters.status === status;
            const n = counts[status] ?? 0;
            return (
              <Link
                key={status}
                href={href({ ...filters, status, q: undefined })}
                aria-current={active ? "page" : undefined}
                className={`-mb-px flex h-11 items-center gap-2 border-b-2 px-3 text-sm ${
                  active ? "border-accent font-semibold text-ink" : "border-transparent font-medium text-muted hover:text-ink"
                }`}
              >
                {STATUS_LABEL[status]}
                {status !== "CANCELLED" && (
                  <span
                    className={`num rounded-full px-1.5 text-xs font-semibold ${
                      active ? "bg-accent-soft-2 text-accent-strong" : "bg-zinc-100 text-muted"
                    }`}
                  >
                    {n}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <form action="/orders" className="flex gap-2 md:w-96" role="search">
          {filters.type && <input type="hidden" name="type" value={filters.type} />}
          {filters.status !== "IN_PROGRESS" && <input type="hidden" name="status" value={filters.status} />}
          <label className="flex h-12 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-muted focus-within:outline-2 focus-within:outline-accent md:h-10 md:rounded-[10px]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              name="q"
              defaultValue={filters.q}
              placeholder="Tên khách, số điện thoại, mã đơn"
              aria-label="Tìm đơn"
              className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none md:text-sm"
            />
          </label>
          <button className={ui.btnSecondary}>Tìm</button>
        </form>

        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
          {[undefined, ...TYPE_ORDER].map((type) => {
            const active = filters.type === type;
            return (
              <Link
                key={type ?? "all"}
                href={href({ ...filters, type })}
                aria-current={active ? "true" : undefined}
                className={`flex h-9 flex-none items-center rounded-full px-3.5 text-[13px] ${
                  active ? "bg-ink font-semibold text-white" : "border border-line bg-surface font-medium text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                {type ? TYPE_LABEL[type] : "Tất cả loại"}
              </Link>
            );
          })}
        </div>
      </div>

      {filters.q && (
        <p className="text-sm text-muted">
          {orders.length} kết quả cho “{filters.q}” trong mọi trạng thái ·{" "}
          <Link href={href({ ...filters, q: undefined })} className={ui.link}>
            Xoá tìm kiếm
          </Link>
        </p>
      )}

      {orders.length === 0 ? (
        <div className={ui.empty}>
          {filters.q ? `Không có đơn nào khớp “${filters.q}”.` : "Chưa có đơn nào ở mục này."}
        </div>
      ) : (
        <OrderList orders={orders} showDue={filters.status !== "DELIVERED" || !!filters.q} />
      )}
    </>
  );
}
