import "server-only";
import { db } from "@/lib/db";
import type { ExpenseCategory } from "@/lib/expenses";
import { monthRange, type Month } from "@/lib/month";
import { verifySession } from "./session";
import { shopCache } from "./cache";

export async function listExpenses(month: Month) {
  await verifySession();
  return readExpenses(month);
}

async function readExpenses(month: Month) {
  "use cache: remote";
  shopCache();
  const { start, end } = monthRange(month);
  return db.expense.findMany({
    where: { spentAt: { gte: start, lt: end } },
    orderBy: { spentAt: "desc" },
  });
}

type ExpenseInput = { note: string; amount: number; category: ExpenseCategory };

/** The date is the server time of the call, like payments. */
export async function createExpense(input: ExpenseInput) {
  await verifySession();
  return db.expense.create({ data: input });
}

export async function updateExpense(id: string, input: ExpenseInput) {
  await verifySession();
  return db.expense.update({ where: { id }, data: input });
}

export async function deleteExpense(id: string) {
  await verifySession();
  await db.expense.delete({ where: { id } });
}
