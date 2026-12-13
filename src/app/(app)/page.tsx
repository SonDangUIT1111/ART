import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { OrderCard } from "@/components/order-bits";
import { formatVnd } from "@/lib/money";
import { getHomeData } from "@/server/dashboard";

export const metadata: Metadata = { title: "Tổng quan" };

export default function HomePage() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <h1 className="text-2xl font-extrabold">Tổng quan</h1>
        <Link
          href="/orders/new"
          className="flex h-11 items-center gap-1.5 rounded-xl bg-accent px-4 font-bold text-white hover:bg-accent-strong"
        >
          <span aria-hidden="true" className="text-lg leading-none">+</span> Tạo đơn
        </Link>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <HomeContent />
      </Suspense>
    </div>
  );
}

async function HomeContent() {
  const { inProgress, done, upcoming, missingPrices, debt, monthIncome, monthProfit } = await getHomeData();

  return (
    <>
      {missingPrices > 0 && (
        <Link
          href="/prices"
          className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm"
        >
          <span>
            <b>{missingPrices} mục trong bảng giá đang là 0đ.</b> Nhập giá thật trước khi tạo đơn.
          </span>
          <span className="flex-none font-semibold text-accent">Mở bảng giá →</span>
        </Link>
      )}

      <Link href="/stats" className="flex flex-col gap-3 rounded-2xl bg-ink p-4 text-white">
        <span className="flex flex-col gap-1">
          <span className="text-sm text-gray-300">Đã thu tháng này</span>
          <b className="text-3xl tracking-tight">{formatVnd(monthIncome)}</b>
        </span>
        <span className="flex items-center justify-between text-sm">
          <span className="text-gray-300">
            Lãi tạm tính{" "}
            <b className={monthProfit < 0 ? "text-red-300" : "text-green-300"}>{formatVnd(monthProfit)}</b>
          </span>
          <span className="text-gray-300">Thu chi →</span>
        </span>
      </Link>

      <Link
        href="/customers?debt=1"
        className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4"
      >
        <span className="flex flex-col gap-1">
          <span className="text-sm text-muted">Khách còn nợ</span>
          <b className={`text-2xl ${debt.debt > 0 ? "text-debt" : "text-paid"}`}>{formatVnd(debt.debt)}</b>
        </span>
        <span className="text-sm text-muted">
          {debt.debtors > 0 ? `${debt.debtors} khách →` : "Không ai nợ"}
        </span>
      </Link>

      <div className="grid grid-cols-2 gap-3">
        <Link href="/orders" className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4">
          <span className="text-sm text-muted">Đang làm</span>
          <b className="text-3xl">{inProgress}</b>
        </Link>
        <Link
          href="/orders?status=DONE"
          className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-4"
        >
          <span className="text-sm text-muted">Đã xong, chờ giao</span>
          <b className="text-3xl">{done}</b>
        </Link>
      </div>

      <section className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-lg font-bold">Sắp đến hạn</h2>
          <Link href="/orders" className="text-sm font-semibold text-accent">
            Xem tất cả
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-muted">
            Chưa có đơn nào đang làm.{" "}
            <Link href="/orders/new" className="font-semibold text-accent">
              Tạo đơn đầu tiên
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {upcoming.map((order) => (
              <OrderCard key={order.id} order={order} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
