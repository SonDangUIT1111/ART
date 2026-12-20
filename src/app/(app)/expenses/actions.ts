"use server";

import { updateTag } from "next/cache";
import { SHOP_TAG } from "@/server/cache";
import { z } from "zod";
import { EXPENSE_CATEGORIES } from "@/lib/expenses";
import { createExpense, deleteExpense, updateExpense } from "@/server/expenses";

export type ExpenseState = { error?: string; ok?: boolean } | null;

const expenseSchema = z.object({
  note: z.string().trim().min(1, "Nhập nội dung chi").max(500),
  amount: z
    .string()
    .transform((v) => Number(v.replace(/[.\s,đ]/g, "")))
    .pipe(z.number({ error: "Số tiền không hợp lệ" }).int("Số tiền không hợp lệ").positive("Số tiền phải lớn hơn 0")),
  category: z.enum(EXPENSE_CATEGORIES, { error: "Chọn nhóm chi" }),
});

function parse(formData: FormData) {
  return expenseSchema.safeParse({
    note: formData.get("note") ?? "",
    amount: formData.get("amount") ?? "",
    category: formData.get("category"),
  });
}

export async function saveExpenseAction(
  expenseId: string | null,
  _prev: ExpenseState,
  formData: FormData,
): Promise<ExpenseState> {
  const parsed = parse(formData);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (expenseId) await updateExpense(expenseId, parsed.data);
  else await createExpense(parsed.data);

  updateTag(SHOP_TAG);
  return { ok: true };
}

export async function deleteExpenseAction(expenseId: string): Promise<ExpenseState> {
  await deleteExpense(expenseId);
  updateTag(SHOP_TAG);
  return { ok: true };
}
