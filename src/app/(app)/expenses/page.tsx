import { Suspense } from "react";
import type { Metadata } from "next";
import { MonthNav, resolveMonth } from "@/components/month-nav";
import { currentMonth } from "@/server/clock";
import { toCategory } from "@/lib/expenses";
import { formatVnd } from "@/lib/money";
import { compareMonths, formatMonthParam, parseMonth } from "@/lib/month";
import { listExpenses } from "@/server/expenses";
import { ExpenseList } from "./expense-list";
import { PageHeader } from "@/components/ui";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Chi phí" };

export default function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <Suspense fallback={<PageSkeleton variant="list" header />}>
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
      <PageHeader
        back={{ href: `/stats?m=${formatMonthParam(month)}`, label: "Thu chi" }}
        title="Chi phí"
        actions={<MonthNav month={month} current={current} path="/expenses" />}
      />

      <div className="num flex items-baseline justify-between gap-3 rounded-[14px] border border-line bg-surface px-4 py-3.5 md:max-w-md md:rounded-xl">
        <span className="text-sm text-muted">Tổng chi · {expenses.length} khoản</span>
        <b className="text-xl font-bold tracking-tight">{formatVnd(total)}</b>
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
