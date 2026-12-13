import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ORDER_TYPES, type OrderType } from "@/lib/pricing";
import { findCustomerByPhone, loadPriceTable } from "@/server/orders";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Tạo đơn" };

export default function NewOrderPage({ searchParams }: PageProps<"/orders/new">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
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
        <h1 className="text-2xl font-extrabold">Đơn mới</h1>
      </div>
      <Suspense fallback={<p className="text-sm text-muted">Đang tải bảng giá…</p>}>
        <FormLoader searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function FormLoader({
  searchParams,
}: {
  searchParams: PageProps<"/orders/new">["searchParams"];
}) {
  const [sp, priceTable] = await Promise.all([searchParams, loadPriceTable()]);
  const type = Array.isArray(sp.type) ? sp.type[0] : sp.type;
  const initialType = ORDER_TYPES.includes(type as OrderType)
    ? (type as OrderType)
    : "SIGNBOARD";
  const phone = (Array.isArray(sp.phone) ? sp.phone[0] : sp.phone) ?? "";
  const initialCustomer = phone ? await findCustomerByPhone(phone) : undefined;
  return (
    <OrderForm
      priceTable={priceTable}
      initialType={initialType}
      initialPhone={phone}
      initialCustomer={initialCustomer}
    />
  );
}
