import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { OrderCard } from "@/components/order-bits";
import { describeSignboard, formatShortDate, formatSize } from "@/lib/orders";
import { formatVnd } from "@/lib/money";
import { getCustomer } from "@/server/customers";
import { BulkPay } from "./bulk-pay";
import { CustomerEdit } from "./customer-edit";

export const metadata: Metadata = { title: "Khách hàng" };

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <CustomerDetail params={params} />
      </Suspense>
    </div>
  );
}

async function CustomerDetail({ params }: { params: PageProps<"/customers/[id]">["params"] }) {
  const { id } = await params;
  const customer = await getCustomer(id);
  if (!customer) notFound();

  // Orders that can be ticked for bulk payment: oldest first.
  const unpaid = customer.orders
    .filter((o) => o.status !== "CANCELLED" && o.balance > 0)
    .reverse()
    .map((o) => ({
      id: o.id,
      code: o.code,
      balance: o.balance,
      total: o.total,
      createdAt: formatShortDate(o.createdAt),
      details: [o.type === "SIGNBOARD" ? describeSignboard(o.options) : null, formatSize(o)]
        .filter(Boolean)
        .join(" · "),
      type: o.type,
      status: o.status,
    }));
  const settled = customer.orders.filter((o) => o.status === "CANCELLED" || o.balance <= 0);

  return (
    <>
      <div className="flex items-center gap-1">
        <Link
          href="/customers"
          aria-label="Quay lại danh sách khách"
          className="-ml-2 flex size-11 items-center justify-center rounded-lg hover:bg-gray-200"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="truncate text-2xl font-extrabold">{customer.name}</h1>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5 text-sm">
            <a href={`tel:${customer.phone}`} className="font-semibold text-accent">
              {customer.phone}
            </a>
            {customer.note && <p className="whitespace-pre-line text-muted">{customer.note}</p>}
          </div>
          <CustomerEdit customerId={customer.id} name={customer.name} note={customer.note ?? ""} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col">
            <span className="text-xs text-muted">Số đơn</span>
            <b>{customer.orderCount}</b>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted">Tổng tiền</span>
            <b>{formatVnd(customer.total)}</b>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted">Còn nợ</span>
            <b className={customer.debt > 0 ? "text-debt" : "text-paid"}>{formatVnd(customer.debt)}</b>
          </div>
        </div>
        <Link
          href={`/orders/new?phone=${encodeURIComponent(customer.phone)}`}
          className="flex h-11 items-center justify-center rounded-xl border border-gray-300 text-sm font-semibold hover:bg-gray-50"
        >
          + Tạo đơn mới
        </Link>
      </section>

      {unpaid.length > 0 && <BulkPay customerId={customer.id} orders={unpaid} />}

      {settled.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Đơn đã trả đủ / đã huỷ</h2>
          <div className="grid gap-3">
            {settled.map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
          </div>
        </section>
      )}

      {customer.orders.length === 0 && (
        <p className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-muted">
          Khách này chưa có đơn nào.
        </p>
      )}
    </>
  );
}
