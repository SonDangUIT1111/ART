"use server";

import { updateTag } from "next/cache";
import { SHOP_TAG } from "@/server/cache";
import { z } from "zod";
import { updateCustomer } from "@/server/customers";
import { PaymentError, payOrdersInFull } from "@/server/payments";

export type BulkPayState = { error?: string; ok?: { count: number; amount: number } } | null;

const methodSchema = z.enum(["CASH", "TRANSFER"], { error: "Chọn hình thức trả" });

export async function payOrdersAction(
  customerId: string,
  _prev: BulkPayState,
  formData: FormData,
): Promise<BulkPayState> {
  const orderIds = formData.getAll("orderId").filter((v): v is string => typeof v === "string");
  const method = methodSchema.safeParse(formData.get("method"));
  if (!method.success) return { error: method.error.issues[0].message };
  const note = formData.get("note");

  try {
    const result = await payOrdersInFull(customerId, orderIds, {
      method: method.data,
      note: typeof note === "string" && note.trim() ? note.trim() : undefined,
    });
    updateTag(SHOP_TAG);
    return { ok: result };
  } catch (error) {
    if (error instanceof PaymentError) return { error: error.message };
    throw error;
  }
}

export type CustomerState = { error?: string; ok?: boolean } | null;

const customerSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên khách").max(200),
  note: z.string().trim().max(2000).optional(),
});

export async function updateCustomerAction(
  customerId: string,
  _prev: CustomerState,
  formData: FormData,
): Promise<CustomerState> {
  const parsed = customerSchema.safeParse({
    name: formData.get("name") ?? "",
    note: formData.get("note") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await updateCustomer(customerId, parsed.data);
  updateTag(SHOP_TAG);
  return { ok: true };
}
