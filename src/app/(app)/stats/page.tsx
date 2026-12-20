import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { BarList, IncomeExpenseChart } from "@/components/charts";
import { MonthNav, resolveMonth } from "@/components/month-nav";
import { currentMonth } from "@/server/clock";
import { CATEGORY_SHORT } from "@/lib/expenses";
import { formatVnd } from "@/lib/money";
import { formatMonthParam, monthLabel, parseMonth, shortMonthLabel } from "@/lib/month";
import { TYPE_LABEL, TYPE_ORDER } from "@/lib/orders";
import { getMonthStats } from "@/server/stats";
import { PageHeader, ui } from "@/components/ui";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Thu chi" };

export default function StatsPage({ searchParams }: PageProps<"/stats">) {
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <Suspense fallback={<PageSkeleton variant="stats" header />}>
        <StatsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function Tile({ label, value, tone, note }: { label: string; value: number; tone?: string; note?: string }) {
  return (
    <div className="num flex flex-col gap-1 rounded-[14px] border border-line bg-surface p-3.5 md:rounded-xl md:p-[18px]">
      <span className="text-[13px] text-muted">{label}</span>
      <b className={`text-lg leading-tight font-bold tracking-tight md:text-2xl ${tone ?? ""}`}>{formatVnd(value)}</b>
      {note && <span className="text-xs text-muted">{note}</span>}
    </div>
  );
}

async function StatsContent({ searchParams }: { searchParams: PageProps<"/stats">["searchParams"] }) {
  const sp = await searchParams;
  const current = await currentMonth();
  const month = resolveMonth(sp.m, current, parseMonth);
  const s = await getMonthStats(month);

  const cash = s.incomeByMethod.CASH ?? 0;
  const transfer = s.incomeByMethod.TRANSFER ?? 0;
  const ordersCreated = s.ordersByType.reduce((sum, r) => sum + r.count, 0);

  return (
    <>
      <PageHeader
        title="Thu chi"
        actions={
          <>
            <MonthNav month={month} current={current} path="/stats" />
            <Link href={`/expenses?m=${formatMonthParam(month)}`} className={ui.btnSecondary}>
              Chi phí
            </Link>
          </>
        }
      />

      <section
        className={`num flex flex-col gap-1.5 rounded-[18px] p-[18px] text-white md:rounded-xl md:p-6 ${
          s.profit < 0 ? "bg-debt" : "bg-accent"
        }`}
      >
        <span className="text-sm text-emerald-100">Lãi {monthLabel(month).toLowerCase()}</span>
        <b className="text-[34px] leading-none font-bold tracking-tight md:text-5xl">{formatVnd(s.profit)}</b>
        <span className="text-[13px] text-emerald-100">Thu − chi, tính theo tiền thực nhận</span>
      </section>

      <div className="grid grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-4">
        <Tile
          label="Đã thu"
          value={s.income}
          note={s.income > 0 ? `Tiền mặt ${formatVnd(cash)} · CK ${formatVnd(transfer)}` : "Chưa có khoản thu"}
        />
        <Tile label="Chi phí" value={s.expense} note={undefined} />
        <Tile label="Giá trị đơn mới" value={s.ordersByType.reduce((sum, r) => sum + r.total, 0)} note={`${ordersCreated} đơn tạo trong tháng`} />
        <Tile label="Khách còn nợ (hiện tại)" value={s.debt.debt} tone={s.debt.debt > 0 ? "text-debt" : "text-paid"} note={`${s.debt.debtors} khách`} />
      </div>

      <section className={`${ui.card} p-4 md:p-5`}>
        <IncomeExpenseChart
          data={s.series.map((p) => ({
            label: shortMonthLabel(p.month),
            fullLabel: monthLabel(p.month),
            income: p.income,
            expense: p.expense,
          }))}
        />
      </section>

      <div className="grid gap-3 md:grid-cols-2">
        <section className={`${ui.card} p-4 md:p-5`}>
          <BarList
            title="Thu theo loại đơn"
            empty="Chưa có khoản thu trong tháng."
            rows={TYPE_ORDER.map((t) => {
              const created = s.ordersByType.find((r) => r.type === t)?.count ?? 0;
              return {
                label: TYPE_LABEL[t],
                value: s.incomeByType.find((r) => r.type === t)?.amount ?? 0,
                sub: created ? `${created} đơn mới` : undefined,
              };
            })}
          />
        </section>
        <section className={`${ui.card} flex flex-col gap-3 p-4 md:p-5`}>
          <BarList
            title="Chi theo nhóm"
            color="#f47230"
            empty="Chưa có khoản chi trong tháng."
            rows={s.expenseByCategory.map((r) => ({ label: CATEGORY_SHORT[r.category], value: r.amount }))}
          />
          <Link
            href={`/expenses?m=${formatMonthParam(month)}`}
            className={`${ui.btnSecondary} mt-auto`}
          >
            Xem và nhập chi phí →
          </Link>
        </section>
      </div>

      <p className="text-xs text-muted">
        Thu tính theo ngày khách trả tiền (gồm cả tiền cọc), chi tính theo ngày nhập khoản chi, theo giờ Việt Nam.
      </p>
    </>
  );
}
