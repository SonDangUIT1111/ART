import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { OrderList } from "@/components/order-bits";
import { Avatar, PageHeader, PlusIcon, ui } from "@/components/ui";
import { describeSignboard, formatShortDate, formatSize } from "@/lib/orders";
import { formatVnd } from "@/lib/money";
import { getCustomer } from "@/server/customers";
import { BulkPay } from "./bulk-pay";
import { CustomerEdit } from "./customer-edit";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Khách hàng" };

export default function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Suspense fallback={<PageSkeleton variant="detail" header />}>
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

  const stats = [
    { label: "Số đơn", value: String(customer.orderCount) },
    { label: "Tổng tiền", value: formatVnd(customer.total) },
    { label: "Đã trả", value: formatVnd(customer.total - customer.debt), tone: "text-paid" },
  ];

  return (
    <>
      <PageHeader
        back={{ href: "/customers", label: "Khách hàng" }}
        title={
          <span className="flex items-center gap-3.5">
            <Avatar name={customer.name} size="lg" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate">{customer.name}</span>
              <span className="text-sm font-normal tracking-normal text-muted">
                <a href={`tel:${customer.phone}`} className="font-medium text-accent">
                  {customer.phone}
                </a>
                {customer.note && <span className="whitespace-pre-line"> · {customer.note}</span>}
              </span>
            </span>
          </span>
        }
        actions={
          <>
            <a href={`tel:${customer.phone}`} className={`${ui.btnSecondary} md:hidden`}>
              Gọi
            </a>
            <CustomerEdit customerId={customer.id} name={customer.name} note={customer.note ?? ""} />
            <Link href={`/orders/new?phone=${encodeURIComponent(customer.phone)}`} className={ui.btnPrimary}>
              <PlusIcon /> Tạo đơn
            </Link>
          </>
        }
      />

      <section className="num grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-3">
        {stats.map((s) => (
          <div key={s.label} className="flex flex-col gap-0.5 rounded-[14px] border border-line bg-surface p-3.5 md:rounded-xl md:p-4">
            <span className="text-[13px] text-muted">{s.label}</span>
            <b className={`text-lg font-bold tracking-tight ${s.tone ?? ""}`}>{s.value}</b>
          </div>
        ))}
        <div
          className={`flex flex-col gap-0.5 rounded-[14px] border p-3.5 md:rounded-xl md:p-4 ${
            customer.debt > 0 ? "border-debt-line bg-debt-soft" : "border-green-200 bg-paid-soft"
          }`}
        >
          <span className={`text-[13px] ${customer.debt > 0 ? "text-red-900" : "text-green-900"}`}>Còn nợ</span>
          <b className={`text-lg font-bold tracking-tight ${customer.debt > 0 ? "text-debt" : "text-paid"}`}>
            {formatVnd(customer.debt)}
          </b>
        </div>
      </section>

      {unpaid.length > 0 && <BulkPay customerId={customer.id} orders={unpaid} />}

      {settled.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className={ui.cardTitle}>Đơn đã trả đủ / đã huỷ</h2>
          <OrderList orders={settled} showDue={false} />
        </section>
      )}

      {customer.orders.length === 0 && <p className={ui.empty}>Khách này chưa có đơn nào.</p>}
    </>
  );
}
