import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { formatVnd } from "@/lib/money";
import { Avatar, ChevronRight, PageHeader, ui } from "@/components/ui";
import { getDebtSummary, listCustomers } from "@/server/customers";
import { PageSkeleton } from "@/components/states";

export const metadata: Metadata = { title: "Khách hàng" };

export default function CustomersPage({ searchParams }: PageProps<"/customers">) {
  return (
    <div className="flex flex-col gap-4 md:gap-5">
      <PageHeader title="Khách hàng" />
      <Suspense fallback={<PageSkeleton variant="list" />}>
        <CustomersContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CustomersContent({
  searchParams,
}: {
  searchParams: PageProps<"/customers">["searchParams"];
}) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const q = one(sp.q)?.trim() || undefined;
  const debtOnly = one(sp.debt) === "1";
  const [customers, summary] = await Promise.all([listCustomers({ q, debtOnly }), getDebtSummary()]);

  const tab = (active: boolean) =>
    `flex h-9 items-center justify-center rounded-[9px] px-4 text-sm ${
      active ? "bg-surface font-semibold text-ink shadow-sm" : "font-medium text-muted hover:text-ink"
    }`;
  const withQ = (base: string) =>
    q ? `${base}${base.includes("?") ? "&" : "?"}q=${encodeURIComponent(q)}` : base;

  return (
    <>
      <Link
        href="/customers?debt=1"
        className="num flex items-center justify-between gap-3 rounded-[14px] border border-debt-line bg-debt-soft p-4 text-red-950 md:max-w-md md:rounded-xl md:p-[18px]"
      >
        <span className="flex flex-col gap-1">
          <span className="text-[13px] text-red-900">Khách còn nợ</span>
          <b className="text-2xl leading-tight font-bold tracking-tight text-debt">{formatVnd(summary.debt)}</b>
          <span className="text-[13px] text-red-900">
            {summary.debtors > 0 ? `${summary.debtors} khách đang nợ` : "Không ai nợ"}
          </span>
        </span>
        <span className="text-red-900">
          <ChevronRight />
        </span>
      </Link>

      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-2 rounded-xl bg-zinc-200/70 p-1 md:inline-grid md:w-auto">
          <Link href={withQ("/customers")} aria-current={!debtOnly ? "page" : undefined} className={tab(!debtOnly)}>
            Tất cả
          </Link>
          <Link href={withQ("/customers?debt=1")} aria-current={debtOnly ? "page" : undefined} className={tab(debtOnly)}>
            Đang nợ
          </Link>
        </div>

        <form action="/customers" className="flex gap-2 md:w-96" role="search">
          {debtOnly && <input type="hidden" name="debt" value="1" />}
          <label className="flex h-12 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-muted focus-within:outline-2 focus-within:outline-accent md:h-10 md:rounded-[10px]">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              name="q"
              defaultValue={q}
              placeholder="Tên hoặc số điện thoại"
              aria-label="Tìm khách"
              className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none md:text-sm"
            />
          </label>
          <button className={ui.btnSecondary}>Tìm</button>
        </form>
      </div>

      {customers.length === 0 ? (
        <div className={ui.empty}>
          {q
            ? `Không có khách nào khớp “${q}”.`
            : debtOnly
              ? "Không khách nào đang nợ."
              : "Chưa có khách nào. Khách được lưu khi tạo đơn."}
        </div>
      ) : (
        <>
          <ul className="overflow-hidden rounded-[14px] border border-line bg-surface md:hidden">
            {customers.map((c) => (
              <li key={c.id} className="border-b border-line-soft last:border-0">
                <Link href={`/customers/${c.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 active:bg-zinc-50">
                  <Avatar name={c.name} />
                  <div className="flex min-w-0 flex-1 flex-col leading-snug">
                    <b className="truncate font-semibold">{c.name}</b>
                    <span className="text-[13px] text-muted">
                      {c.phone} · {c.orderCount} đơn
                    </span>
                  </div>
                  {c.debt > 0 ? (
                    <b className="num flex-none font-semibold text-debt">{formatVnd(c.debt)}</b>
                  ) : (
                    <span className="flex-none text-sm text-paid">Không nợ</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-line md:block">
            <table className="num w-full min-w-[640px] border-separate border-spacing-0 text-sm">
              <thead className="bg-zinc-50">
                <tr className="[&>th]:border-b [&>th]:border-line [&>th]:px-4 [&>th]:py-2.5 [&>th]:text-left [&>th]:text-xs [&>th]:font-medium [&>th]:text-muted">
                  <th scope="col">Khách hàng</th>
                  <th scope="col">Số điện thoại</th>
                  <th scope="col" className="!text-right">Số đơn</th>
                  <th scope="col" className="!text-right">Tổng tiền</th>
                  <th scope="col" className="!text-right">Còn nợ</th>
                </tr>
              </thead>
              <tbody className="[&>tr:last-child>*]:border-b-0">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-zinc-50 [&>*]:border-b [&>*]:border-line-soft [&>*]:px-4 [&>*]:py-2.5">
                    <td>
                      <Link href={`/customers/${c.id}`} className="flex items-center gap-3 font-semibold hover:text-accent">
                        <Avatar name={c.name} />
                        {c.name}
                      </Link>
                    </td>
                    <td className="text-muted">{c.phone}</td>
                    <td className="text-right">{c.orderCount}</td>
                    <td className="text-right">{formatVnd(c.total)}</td>
                    <td className="text-right">
                      {c.debt > 0 ? (
                        <b className="font-semibold text-debt">{formatVnd(c.debt)}</b>
                      ) : (
                        <span className="text-paid">Không nợ</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
