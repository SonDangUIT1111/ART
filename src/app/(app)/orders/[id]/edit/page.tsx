import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cmToMetres } from "@/lib/orders";
import type { SignboardOptions } from "@/lib/pricing";
import { getOrderForEdit } from "@/server/orders";
import { OrderForm, type OrderFormValues } from "../../new/order-form";

export const metadata: Metadata = { title: "Sửa đơn" };

const vnd = new Intl.NumberFormat("vi-VN");
const money = (n: number) => (n > 0 ? vnd.format(n) : "");

function toSign(options: unknown): SignboardOptions {
  const o = (options ?? {}) as Partial<SignboardOptions>;
  return {
    material: o.material === "BAT" ? "BAT" : "TOLE",
    faces: o.faces === 2 ? 2 : 1,
    toleLayers: o.toleLayers === 2 ? 2 : 1,
    hasFooter: o.hasFooter === true,
    hasDelivery: o.hasDelivery === true,
  };
}

export default function EditOrderPage({ params }: PageProps<"/orders/[id]/edit">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải đơn…</p>}>
        <EditLoader params={params} />
      </Suspense>
    </div>
  );
}

async function EditLoader({ params }: { params: PageProps<"/orders/[id]/edit">["params"] }) {
  const { id } = await params;
  const found = await getOrderForEdit(id);
  if (!found) notFound();
  const { order, priceTable } = found;

  const header = (
    <div className="flex items-center gap-1">
      <Link
        href={`/orders/${order.id}`}
        aria-label="Quay lại chi tiết đơn"
        className="-ml-2 flex size-11 items-center justify-center rounded-lg hover:bg-gray-200"
      >
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
      </Link>
      <h1 className="text-2xl font-extrabold">Sửa đơn #{order.code}</h1>
    </div>
  );

  if (order.status === "CANCELLED") {
    return (
      <>
        {header}
        <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-gray-700">
          Đơn này đã huỷ. Mở lại đơn ở trang chi tiết trước khi sửa.
        </p>
      </>
    );
  }

  const initial: OrderFormValues = {
    phone: order.customer.phone,
    name: order.customer.name,
    width: order.widthCm != null ? cmToMetres(order.widthCm) : "",
    height: order.heightCm != null ? cmToMetres(order.heightCm) : "",
    quantity: String(order.quantity),
    unitPrice: order.type === "OTHER" ? money(order.unitPrice) : "",
    sign: toSign(order.options),
    extraCost: money(order.extraCost),
    discount: money(order.discount),
    // Due dates are stored as UTC midnight of the chosen day.
    dueDate: order.dueDate ? order.dueDate.toISOString().slice(0, 10) : "",
    note: order.note ?? "",
  };

  return (
    <>
      {header}
      <p className="text-sm text-muted">
        Giá giữ theo lúc tạo đơn. Chỉ phần mới thêm (ví dụ đổi chất liệu, thêm chân bảng) mới
        lấy giá hiện tại trong bảng giá.
      </p>
      <OrderForm
        priceTable={priceTable}
        initialType={order.type}
        initial={initial}
        edit={{ orderId: order.id, paid: order.paid }}
      />
    </>
  );
}
