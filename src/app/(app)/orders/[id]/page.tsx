import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { OrderStatusPill, TypeLabel } from "@/components/order-bits";
import { PageHeader, ui } from "@/components/ui";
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
import { PaymentsPanel } from "./payments-panel";
import { SharePreviews } from "./share-previews";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Chi tiết đơn" };

export default function OrderPage({ params }: PageProps<"/orders/[id]">) {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <Suspense fallback={<PageSkeleton variant="detail" header />}>
        <OrderDetail params={params} />
      </Suspense>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="num flex min-h-10 items-center justify-between gap-4 border-b border-line-soft py-2 text-sm last:border-0">
      <span className="text-muted">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

async function OrderDetail({ params }: { params: PageProps<"/orders/[id]">["params"] }) {
  const { id } = await params;
  const order = await getOrder(id);
  if (!order) notFound();

  const stepIndex = STATUS_STEPS.indexOf(order.status);
  const paidPct = order.total > 0 ? Math.min(100, Math.round((order.paid / order.total) * 100)) : 100;

  return (
    <>
      <PageHeader
        back={{ href: "/orders", label: "Đơn hàng" }}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {order.code}
            <span className="flex items-center gap-2 text-sm font-normal tracking-normal">
              <TypeLabel type={order.type} />
              <OrderStatusPill status={order.status} balance={order.balance} />
            </span>
          </span>
        }
        actions={
          order.status !== "CANCELLED" && (
            <Link href={`/orders/${order.id}/edit`} className={ui.btnSecondary}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 20h4L19 9l-4-4L4 16v4z" />
              </svg>
              Sửa đơn
            </Link>
          )
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          <section className={`${ui.card} flex flex-col gap-4 p-4 md:p-5`}>
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <Link href={`/customers/${order.customer.id}`} className="text-lg font-semibold hover:underline">
                  {order.customer.name}
                </Link>
                <span className="text-sm text-muted">
                  <a href={`tel:${order.customer.phone}`} className="underline-offset-2 hover:underline">
                    {order.customer.phone}
                  </a>
                  {" · "}Tạo {formatShortDate(order.createdAt)}
                  {order.dueDate && ` · Hẹn giao ${formatShortDate(order.dueDate)}`}
                </span>
              </div>
              <a href={`tel:${order.customer.phone}`} aria-label={`Gọi ${order.customer.name}`} className={`${ui.btnSecondary} size-11 flex-none px-0 md:size-10`}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
                </svg>
              </a>
            </div>

            {order.status !== "CANCELLED" && (
              <ol className="grid grid-cols-3 gap-2" aria-label="Tiến độ">
                {STATUS_STEPS.map((step, i) => {
                  const reached = i <= stepIndex;
                  return (
                    <li key={step} className="flex flex-col gap-1.5" aria-current={i === stepIndex ? "step" : undefined}>
                      <div className={`h-1.5 rounded-full ${reached ? "bg-accent" : "bg-zinc-200"}`} />
                      <span className={`text-xs ${i === stepIndex ? "font-semibold text-accent-strong" : reached ? "text-zinc-700" : "text-muted"}`}>
                        {i + 1}. {STATUS_LABEL[step]}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            <StatusActions orderId={order.id} status={order.status} />
          </section>

          <section className={`${ui.card} flex flex-col px-4 py-2 md:px-5`}>
            <h2 className={`${ui.cardTitle} pt-2 pb-1`}>Chi tiết</h2>
            {order.widthCm != null && order.heightCm != null && (
              <Row
                label="Kích thước"
                value={`${cmToMetres(order.widthCm)} × ${cmToMetres(order.heightCm)} m · ${order.quantity} cái`}
              />
            )}
            {order.type === "OTHER" && <Row label="Số lượng" value={`${order.quantity}`} />}
            {order.type === "SIGNBOARD" && <Row label="Quy cách" value={describeSignboard(order.options)} />}
            <Row label="Đơn giá" value={`${formatVnd(order.unitPrice)}${order.priceKey ? "/m²" : ""}`} />
            {order.footer > 0 && <Row label="Chân bảng" value={`+${formatVnd(order.footer)}`} />}
            {order.delivery > 0 && <Row label="Giao hàng" value={`+${formatVnd(order.delivery)}`} />}
            {order.extraCost > 0 && <Row label="Chi phí phát sinh" value={`+${formatVnd(order.extraCost)}`} />}
            <Row label="Tạm tính" value={formatVnd(order.subtotal)} />
            {order.discount > 0 && <Row label="Giảm giá" value={`−${formatVnd(order.discount)}`} />}
            <Row label="Thành tiền" value={<b className="text-base font-bold">{formatVnd(order.total)}</b>} />
          </section>

          <ImageGallery
            title="Ảnh preview cho khách"
            images={order.images.filter((img) => img.kind === "PREVIEW")}
            alt={`Preview đơn ${order.code}`}
            action={(urls) => <SharePreviews urls={urls} code={order.code} />}
          />
          <ImageGallery
            title="Ảnh ghi chú"
            images={order.images.filter((img) => img.kind === "NOTE")}
            alt={`Ảnh ghi chú đơn ${order.code}`}
          />

          {order.note && (
            <section className={`${ui.card} flex flex-col gap-2 p-4 md:p-5`}>
              <h2 className={ui.cardTitle}>Ghi chú</h2>
              <p className="text-sm leading-relaxed whitespace-pre-line text-zinc-700">{order.note}</p>
            </section>
          )}
        </div>

        <section className={`${ui.card} num flex flex-col gap-3 p-4 md:p-5 lg:sticky lg:top-4`}>
          <h2 className={ui.cardTitle}>Thanh toán</h2>
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col">
              <span className="text-xs text-muted">Thành tiền</span>
              <b className="font-semibold">{formatVnd(order.total)}</b>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-muted">Đã trả</span>
              <b className="font-semibold text-paid">{formatVnd(order.paid)}</b>
            </div>
            <div className="flex flex-col">
              <span className="text-xs text-muted">Còn nợ</span>
              <b className={`font-semibold ${order.balance > 0 ? "text-debt" : "text-paid"}`}>
                {formatVnd(Math.max(order.balance, 0))}
              </b>
            </div>
          </div>
          {order.status !== "CANCELLED" && (
            <div
              className="h-2 overflow-hidden rounded-full bg-zinc-100"
              role="progressbar"
              aria-label="Đã thanh toán"
              aria-valuenow={paidPct}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="h-full rounded-full bg-paid" style={{ width: `${paidPct}%` }} />
            </div>
          )}
          <PaymentsPanel
            orderId={order.id}
            balance={order.balance}
            cancelled={order.status === "CANCELLED"}
            payments={order.payments.map((p) => ({
              id: p.id,
              amount: p.amount,
              kind: p.kind,
              method: p.method,
              paidAt: p.paidAt.toISOString(),
              note: p.note,
              batchId: p.batchId,
            }))}
          />
        </section>
      </div>
    </>
  );
}

function ImageGallery({
  title,
  images,
  alt,
  action,
}: {
  title: string;
  images: { id: string; url: string }[];
  alt: string;
  action?: (urls: string[]) => React.ReactNode;
}) {
  if (images.length === 0) return null;
  return (
    <section className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <h2 className={ui.cardTitle}>
          {title} <span className="font-normal text-muted">· {images.length}</span>
        </h2>
        {action?.(images.map((img) => img.url))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {images.map((img, i) => (
          <a
            key={img.id}
            href={img.url}
            target="_blank"
            rel="noreferrer"
            className="relative block aspect-square overflow-hidden rounded-xl border border-line bg-zinc-50"
          >
            <Image
              src={img.url}
              alt={`${alt} (${i + 1})`}
              fill
              sizes="(min-width: 1024px) 240px, (min-width: 640px) 33vw, 50vw"
              className="object-cover"
            />
          </a>
        ))}
      </div>
    </section>
  );
}
