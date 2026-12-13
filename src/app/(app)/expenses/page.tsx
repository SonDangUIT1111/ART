import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { MonthNav, resolveMonth } from "@/components/month-nav";
import { currentMonth } from "@/server/clock";
import { toCategory } from "@/lib/expenses";
import { formatVnd } from "@/lib/money";
import { compareMonths, formatMonthParam, parseMonth } from "@/lib/month";
import { listExpenses } from "@/server/expenses";
import { ExpenseList } from "./expense-list";

export const metadata: Metadata = { title: "Chi phí" };

export default function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
        <ExpensesContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ExpensesContent({ searchParams }: { searchParams: PageProps<"/expenses">["searchParams"] }) {
  const sp = await searchParams;
  const current = await currentMonth();
  const month = resolveMonth(sp.m, current, parseMonth);
  const expenses = await listExpenses(month);
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const isCurrent = compareMonths(month, current) === 0;

  return (
    <>
      <div className="flex items-center gap-1">
        <Link
          href={`/stats?m=${formatMonthParam(month)}`}
          aria-label="Quay lại Thu chi"
          className="-ml-2 flex size-11 items-center justify-center rounded-lg hover:bg-gray-200"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="text-2xl font-extrabold">Chi phí</h1>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <MonthNav month={month} current={current} path="/expenses" />
        <span className="text-sm text-muted">
          Tổng chi <b className="text-ink">{formatVnd(total)}</b>
        </span>
      </div>

      <ExpenseList
        canAdd={isCurrent}
        expenses={expenses.map((e) => ({
          id: e.id,
          note: e.note,
          amount: e.amount,
          category: toCategory(e.category),
          spentAt: e.spentAt.toISOString(),
        }))}
      />
    </>
  );
}
