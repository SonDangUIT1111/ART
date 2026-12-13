import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { StatusBadge, TypeBadge } from "@/components/order-bits";
import {
  STATUS_LABEL,
  STATUS_STEPS,
  cmToMetres,
  describeSignboard,
  formatShortDate,
} from "@/lib/orders";
import { formatVnd } from "@/lib/money";
import { getOrder } from "@/server/orders";
import { StatusActions } from "./status-actions";

export const metadata: Metadata = { title: "Chi tiết đơn" };

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải đơn…</p>}>
        <OrderDetail params={params} />
      </Suspense>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-4 border-b border-gray-100 py-2 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

const PAYMENT_KIND = { DEPOSIT: "Đặt cọc", PAYMENT: "Thanh toán" } as const;
const PAYMENT_METHOD = { CASH: "Tiền mặt", TRANSFER: "Chuyển khoản" } as const;

async function OrderDetail({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  const stepIndex = STATUS_STEPS.indexOf(order.status);
  const paidPct = order.total > 0 ? Math.min(100, Math.round((order.paid / order.total) * 100)) : 100;
  // Footer + delivery are not stored separately: derive them for signboards
  // with the same integer maths as lib/pricing.
  const surcharges =
    order.type === "SIGNBOARD" && order.widthCm != null && order.heightCm != null
      ? order.subtotal -
        order.extraCost -
        Math.round((order.widthCm * order.heightCm * order.unitPrice * order.quantity) / 10_000)
      : 0;

  return (
    <>
      <div className="flex items-center gap-1">
        <Link
          href="/orders"
          aria-label="Quay lại danh sách đơn"
          className="-ml-2 flex size-11 items-center justify-center rounded-lg hover:bg-gray-200"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="text-2xl font-extrabold">#{order.code}</h1>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <TypeBadge type={order.type} />
            {order.status === "CANCELLED" && <StatusBadge status={order.status} />}
          </div>
          <b className="text-lg">{order.customer.name}</b>
          <span className="text-sm text-muted">
            <a href={`tel:${order.customer.phone}`} className="underline-offset-2 hover:underline">
              {order.customer.phone}
            </a>
            {" · "}Tạo {formatShortDate(order.createdAt)}
            {order.dueDate && ` · Hẹn giao ${formatShortDate(order.dueDate)}`}
          </span>
        </div>

        {order.status !== "CANCELLED" && (
          <ol className="grid grid-cols-3 gap-1.5" aria-label="Tiến độ">
            {STATUS_STEPS.map((step, i) => {
              const reached = i <= stepIndex;
              return (
                <li key={step} className="flex flex-col gap-1.5" aria-current={i === stepIndex ? "step" : undefined}>
                  <div className={`h-1.5 rounded-full ${reached ? "bg-accent" : "bg-gray-200"}`} />
                  <span className={`text-xs ${i === stepIndex ? "font-bold text-accent-strong" : "text-muted"}`}>
                    {STATUS_LABEL[step]}
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <StatusActions orderId={order.id} status={order.status} />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
        <h2 className="font-bold">Thanh toán</h2>
        <div className="grid grid-cols-3 gap-2">
          <div className="flex flex-col">
            <span className="text-xs text-muted">Thành tiền</span>
            <b>{formatVnd(order.total)}</b>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted">Đã trả</span>
            <b className="text-paid">{formatVnd(order.paid)}</b>
          </div>
          <div className="flex flex-col">
            <span className="text-xs text-muted">Còn nợ</span>
            <b className={order.balance > 0 ? "text-debt" : "text-paid"}>
              {formatVnd(Math.max(order.balance, 0))}
            </b>
          </div>
        </div>
        {order.status !== "CANCELLED" && (
          <div
            className="h-2 overflow-hidden rounded-full bg-red-100"
            role="progressbar"
            aria-label="Đã thanh toán"
            aria-valuenow={paidPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full bg-green-600" style={{ width: `${paidPct}%` }} />
          </div>
        )}
        {order.payments.length > 0 ? (
          <ul className="border-t border-gray-100">
            {order.payments.map((p) => (
              <li key={p.id} className="flex min-h-13 items-center justify-between border-b border-gray-100 py-2 last:border-0">
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">{PAYMENT_KIND[p.kind]}</span>
                  <span className="text-xs text-muted">
                    {formatShortDate(p.paidAt)} · {PAYMENT_METHOD[p.method]}
                  </span>
                </div>
                <b className="text-sm">{formatVnd(p.amount)}</b>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Chưa có khoản thanh toán nào.</p>
        )}
        <p className="text-xs text-muted">Ghi nhận thanh toán sẽ có ở giai đoạn 2.</p>
      </section>

      <section className="flex flex-col rounded-2xl border border-line bg-surface px-4 py-2">
        <h2 className="pt-2 pb-1 font-bold">Chi tiết</h2>
        {order.widthCm != null && order.heightCm != null && (
          <Row
            label="Kích thước"
            value={`${cmToMetres(order.widthCm)} × ${cmToMetres(order.heightCm)} m · ${order.quantity} cái`}
          />
        )}
        {order.type === "OTHER" && <Row label="Số lượng" value={`${order.quantity}`} />}
        {order.type === "SIGNBOARD" && (
          <Row label="Quy cách" value={describeSignboard(order.options)} />
        )}
        <Row
          label="Đơn giá lúc tạo"
          value={`${formatVnd(order.unitPrice)}${order.priceKey ? "/m²" : ""}`}
        />
        {surcharges > 0 && <Row label="Chân bảng, giao hàng" value={`+${formatVnd(surcharges)}`} />}
        {order.extraCost > 0 && <Row label="Chi phí phát sinh" value={`+${formatVnd(order.extraCost)}`} />}
        <Row label="Tạm tính" value={formatVnd(order.subtotal)} />
        {order.discount > 0 && <Row label="Giảm giá" value={`−${formatVnd(order.discount)}`} />}
        <Row label="Thành tiền" value={<b>{formatVnd(order.total)}</b>} />
      </section>

      {order.note && (
        <section className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
          <h2 className="font-bold">Ghi chú</h2>
          <p className="text-sm leading-relaxed whitespace-pre-line text-gray-700">{order.note}</p>
        </section>
      )}
    </>
  );
}
