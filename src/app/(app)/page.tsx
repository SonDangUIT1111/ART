import { Suspense } from "react";
import type { Metadata } from "next";
import { formatVnd } from "@/lib/money";
import { getHomeData } from "@/server/dashboard";

export const metadata: Metadata = { title: "Tổng quan" };

export default function HomePage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">Giai đoạn 0 · bản nền</p>
        <h1 className="text-2xl font-extrabold">Tổng quan</h1>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <HomeContent />
      </Suspense>
    </div>
  );
}

async function HomeContent() {
  const { inProgress, priceItems } = await getHomeData();

  return (
    <>
      <section className="rounded-2xl bg-ink p-5 text-white">
        <p className="text-sm text-gray-300">Đơn đang làm</p>
        <p className="text-3xl font-extrabold">{inProgress}</p>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <h2 className="border-b border-line px-5 py-4 font-bold">Bảng giá</h2>
        <ul>
          {priceItems.map((item) => (
            <li
              key={item.id}
              className="flex justify-between border-b border-line px-5 py-3 text-sm last:border-0"
            >
              <span>{item.label}</span>
              <span className="font-semibold">
                {formatVnd(item.price)}/{item.unit}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
