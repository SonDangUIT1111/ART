import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { OrderList } from "@/components/order-bits";
import { ChevronRight, Fab, PageHeader, PlusIcon, ui } from "@/components/ui";
import { formatVnd } from "@/lib/money";
import { monthLabel } from "@/lib/month";
import { getHomeData } from "@/server/dashboard";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Tổng quan" };

export default function HomePage() {
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <Suspense fallback={<PageSkeleton variant="dashboard" header />}>
        <HomeContent />
      </Suspense>
      <Fab href="/orders/new" label="Tạo đơn" />
    </div>
  );
}

function pctChange(now: number, before: number) {
  if (before <= 0) return null;
  const p = ((now - before) / before) * 100;
  return `${p >= 0 ? "+" : ""}${p.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
}

async function HomeContent() {
  const d = await getHomeData();
  const trendMax = Math.max(...d.incomeTrend, 1);
  const change = pctChange(d.incomeTrend[5], d.incomeTrend[4]);

  const attention = [
    { label: "Đơn đang làm", n: d.inProgress, dot: "bg-blue-600", href: "/orders" },
    { label: "Đã xong, chờ giao", n: d.done, dot: "bg-amber-600", href: "/orders?status=DONE" },
    { label: "Đã giao nhưng còn nợ", n: d.deliveredUnpaid, dot: "bg-debt", href: "/orders?status=DELIVERED", red: true },
  ];

  return (
    <>
      <PageHeader
        eyebrow={monthLabel(d.month)}
        title="Tổng quan"
        actions={
          <>
            <Link href="/stats" className={`${ui.btnSecondary} max-md:hidden`}>
              Xem thu chi
            </Link>
            <Link href="/orders/new" className={`${ui.btnPrimary} max-md:hidden`}>
              <PlusIcon /> Tạo đơn
            </Link>
          </>
        }
      />

      {d.missingPrices > 0 && (
        <Link
          href="/prices"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <span>
            <b>{d.missingPrices} mục trong bảng giá đang là 0đ.</b> Nhập giá thật trước khi tạo đơn.
          </span>
          <span className="flex-none font-semibold text-accent">Mở bảng giá →</span>
        </Link>
      )}

      <section aria-label={`Số liệu ${monthLabel(d.month)}`} className="num grid grid-cols-2 gap-2.5 lg:grid-cols-4 md:gap-3">
        <Link
          href="/stats"
          className="col-span-2 flex flex-col gap-2.5 rounded-2xl bg-ink p-[18px] text-white lg:col-span-1 md:rounded-xl"
        >
          <span className="flex items-center justify-between text-[13px] text-zinc-300">
            Đã thu tháng này
            {change && <span className="text-xs font-semibold text-green-300">{change}</span>}
          </span>
          <b className="text-[30px] leading-none font-bold tracking-tight md:text-[28px]">{formatVnd(d.monthIncome)}</b>
          <span aria-hidden="true" className="grid h-7 grid-cols-6 items-end gap-1">
            {d.incomeTrend.map((v, i) => (
              <span
                key={i}
                className={`rounded-[3px] ${i === 5 ? "bg-emerald-400" : "bg-zinc-600"}`}
                style={{ height: `${Math.max(6, (v / trendMax) * 100)}%` }}
              />
            ))}
          </span>
        </Link>
        <Link href="/expenses" className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-surface p-4 md:rounded-xl md:p-[18px]">
          <span className="text-[13px] text-muted">Chi phí</span>
          <b className="text-lg leading-tight font-bold tracking-tight md:text-2xl">{formatVnd(d.monthExpense)}</b>
        </Link>
        <Link href="/stats" className="flex flex-col gap-1.5 rounded-[14px] border border-line bg-surface p-4 md:rounded-xl md:p-[18px]">
          <span className="text-[13px] text-muted">Lãi tạm tính</span>
          <b className={`text-lg leading-tight font-bold tracking-tight md:text-2xl ${d.monthProfit < 0 ? "text-debt" : "text-paid"}`}>
            {formatVnd(d.monthProfit)}
          </b>
        </Link>
        <Link
          href="/customers?debt=1"
          className="col-span-2 flex items-center justify-between gap-3 rounded-[14px] border border-debt-line bg-debt-soft p-4 text-red-950 lg:col-span-1 md:rounded-xl md:p-[18px]"
        >
          <span className="flex flex-col gap-1.5">
            <span className="text-[13px] text-red-900">Khách còn nợ</span>
            <b className="text-lg leading-tight font-bold tracking-tight text-debt md:text-2xl">{formatVnd(d.debt.debt)}</b>
            <span className="text-[13px] text-red-900">
              {d.debt.debtors > 0 ? `${d.debt.debtors} khách · Xem danh sách` : "Không ai nợ"}
            </span>
          </span>
          <span className="text-red-900 lg:hidden">
            <ChevronRight />
          </span>
        </Link>
      </section>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section className="flex flex-col gap-3 lg:order-2">
          <h2 className={ui.cardTitle}>Cần chú ý</h2>
          <div className="flex flex-col gap-2">
            {attention.map((a) => (
              <Link
                key={a.label}
                href={a.href}
                className={`num flex min-h-[52px] items-center gap-3 rounded-xl px-3.5 ${
                  a.red && a.n > 0 ? "bg-debt-soft" : "border border-line bg-surface md:border-0 md:bg-zinc-50"
                }`}
              >
                <span aria-hidden="true" className={`size-2 rounded-full ${a.dot}`} />
                <span className="flex-1">{a.label}</span>
                <b className={`text-lg ${a.red && a.n > 0 ? "text-debt" : ""}`}>{a.n}</b>
              </Link>
            ))}
          </div>
        </section>

        <section className="flex min-w-0 flex-col gap-3 lg:order-1">
          <div className="flex items-baseline justify-between">
            <h2 className={ui.cardTitle}>Sắp đến hẹn giao</h2>
            <Link href="/orders" className={`text-sm ${ui.link}`}>
              Tất cả đơn →
            </Link>
          </div>
          {d.upcoming.length === 0 ? (
            <div className={ui.empty}>
              Chưa có đơn nào đang làm.{" "}
              <Link href="/orders/new" className={ui.link}>
                Tạo đơn đầu tiên
              </Link>
            </div>
          ) : (
            <OrderList orders={d.upcoming} compact />
          )}
        </section>
      </div>
    </>
  );
}
