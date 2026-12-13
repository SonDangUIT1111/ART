import { Suspense } from "react";
import type { Metadata } from "next";
import { listPriceItems } from "@/server/prices";
import { PricesForm } from "./prices-form";

export const metadata: Metadata = { title: "Bảng giá" };

export default function PricesPage() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div>
        <h1 className="text-2xl font-extrabold">Bảng giá</h1>
        <p className="text-sm text-muted">
          Giá mới chỉ áp dụng cho đơn tạo sau khi lưu. Đơn cũ giữ nguyên đơn giá lúc tạo.
        </p>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <PricesLoader />
      </Suspense>
    </div>
  );
}

async function PricesLoader() {
  const items = await listPriceItems();
  return (
    <PricesForm
      items={items.map((i) => ({ key: i.key, label: i.label, unit: i.unit, price: i.price }))}
    />
  );
}
