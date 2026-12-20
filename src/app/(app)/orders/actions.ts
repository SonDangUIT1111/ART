"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PricingError } from "@/lib/pricing";
import { ORDER_STATUSES } from "@/lib/orders";
import { moneyField, parseOrderForm, text } from "@/lib/validation/order-form";
import {
  OrderError,
  createOrder,
  findCustomerByPhone,
  updateOrder,
  updateOrderStatus,
} from "@/server/orders";
import { PaymentError, deletePayment, recordPayment } from "@/server/payments";

export type { CreateOrderState } from "@/lib/validation/order-form";
import type { CreateOrderState } from "@/lib/validation/order-form";

export async function createOrderAction(
  _prev: CreateOrderState,
  formData: FormData,
): Promise<CreateOrderState> {
  const parsed = parseOrderForm(formData, text(formData, "type"));
  if ("state" in parsed) return parsed.state;

  let orderId: string;
  try {
    orderId = (await createOrder(parsed.data)).id;
  } catch (error) {
    if (error instanceof PricingError) return { error: error.message };
    if (error instanceof OrderError) {
      return { error: error.message, fieldErrors: { deposit: error.message } };
    }
    throw error;
  }

  revalidatePath("/", "layout");
  redirect(`/orders/${orderId}`);
}

/** Saves an edited order. The type is the order's own; the form cannot change it. */
export async function updateOrderAction(
  orderId: string,
  type: string,
  _prev: CreateOrderState,
  formData: FormData,
): Promise<CreateOrderState> {
  const parsed = parseOrderForm(formData, type);
  if ("state" in parsed) return parsed.state;

  try {
    await updateOrder(orderId, parsed.data);
  } catch (error) {
    if (error instanceof PricingError || error instanceof OrderError) {
      return { error: error.message };
    }
    throw error;
  }

  revalidatePath("/", "layout");
  redirect(`/orders/${orderId}`);
}

export async function lookupCustomerAction(phone: string) {
  return findCustomerByPhone(phone);
}

export type StatusState = { error?: string } | null;

const statusSchema = z.enum(ORDER_STATUSES);

export async function setOrderStatusAction(
  orderId: string,
  _prev: StatusState,
  formData: FormData,
): Promise<StatusState> {
  const to = statusSchema.safeParse(formData.get("to"));
  if (!to.success) return { error: "Trạng thái không hợp lệ." };
  try {
    await updateOrderStatus(orderId, to.data);
  } catch (error) {
    if (error instanceof Error) return { error: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  return null;
}

export type PaymentState = { error?: string; ok?: boolean } | null;

const methodSchema = z.enum(["CASH", "TRANSFER"], { error: "Chọn hình thức trả" });

export async function recordPaymentAction(
  orderId: string,
  _prev: PaymentState,
  formData: FormData,
): Promise<PaymentState> {
  const amount = Number(moneyField(formData, "amount") ?? "");
  const method = methodSchema.safeParse(formData.get("method"));
  if (!Number.isInteger(amount) || amount <= 0) return { error: "Nhập số tiền hợp lệ." };
  if (!method.success) return { error: method.error.issues[0].message };

  try {
    await recordPayment(orderId, { amount, method: method.data, note: text(formData, "note") });
  } catch (error) {
    if (error instanceof PaymentError) return { error: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deletePaymentAction(paymentId: string): Promise<PaymentState> {
  try {
    await deletePayment(paymentId);
  } catch (error) {
    if (error instanceof PaymentError) return { error: error.message };
    throw error;
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
