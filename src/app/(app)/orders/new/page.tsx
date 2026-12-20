import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import type { Metadata } from "next";
import { ORDER_TYPES, type OrderType } from "@/lib/pricing";
import { findCustomerByPhone, loadPriceTable } from "@/server/orders";
import { OrderForm } from "./order-form";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Tạo đơn" };

export default function NewOrderPage({ searchParams }: PageProps<"/orders/new">) {
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <PageHeader back={{ href: "/orders", label: "Đơn hàng" }} title="Tạo đơn" />
      <Suspense fallback={<PageSkeleton variant="form" />}>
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
