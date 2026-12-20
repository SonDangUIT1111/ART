import { Suspense } from "react";
import type { Metadata } from "next";
import { listPriceItems } from "@/server/prices";
import { PricesForm } from "./prices-form";
import { PageHeader } from "@/components/ui";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Bảng giá" };

export default function PricesPage() {
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <PageHeader title="Bảng giá" />
      <p className="-mt-1 text-sm text-muted md:-mt-2">
        Giá mới chỉ áp dụng cho đơn tạo sau khi lưu. Đơn cũ giữ nguyên đơn giá lúc tạo.
      </p>
      <Suspense fallback={<PageSkeleton variant="form" />}>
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
