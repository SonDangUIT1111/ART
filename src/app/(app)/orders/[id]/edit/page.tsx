import { Suspense } from "react";
import { PageHeader } from "@/components/ui";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { cmToMetres } from "@/lib/orders";
import type { SignboardOptions } from "@/lib/pricing";
import { getOrderForEdit } from "@/server/orders";
import { OrderForm, type OrderFormValues } from "../../new/order-form";
import { PageSkeleton } from "@/components/states";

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
    <div className="flex flex-col gap-4 md:gap-6">
      <Suspense fallback={<PageSkeleton variant="form" header />}>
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
    <PageHeader back={{ href: `/orders/${order.id}`, label: order.code }} title={`Sửa đơn ${order.code}`} />
  );

  if (order.status === "CANCELLED") {
    return (
      <>
        {header}
        <p className="rounded-xl border border-line bg-surface p-4 text-sm text-zinc-700">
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
    noteImages: order.images.filter((i) => i.kind === "NOTE").map((i) => i.url),
    previewImages: order.images.filter((i) => i.kind === "PREVIEW").map((i) => i.url),
  };

  return (
    <>
      {header}
      <p className="-mt-1 text-sm text-muted md:-mt-2">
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
