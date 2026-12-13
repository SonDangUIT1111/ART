import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { formatVnd } from "@/lib/money";
import { listCustomers } from "@/server/customers";

export const metadata: Metadata = { title: "Khách hàng" };

export default function CustomersPage({ searchParams }: PageProps<"/customers">) {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold">Khách hàng</h1>
      <Suspense fallback={<p className="text-sm text-muted">Đang tải…</p>}>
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
  const customers = await listCustomers({ q, debtOnly });
  const totalDebt = customers.reduce((s, c) => s + c.debt, 0);

  const tab = (active: boolean) =>
    `flex h-9 items-center justify-center rounded-lg text-sm ${
      active ? "bg-surface font-bold shadow-sm" : "font-medium text-muted"
    }`;
  const withQ = (base: string) =>
    q ? `${base}${base.includes("?") ? "&" : "?"}q=${encodeURIComponent(q)}` : base;

  return (
    <>
      <form action="/customers" className="flex gap-2" role="search">
        {debtOnly && <input type="hidden" name="debt" value="1" />}
        <label className="flex h-11 flex-1 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-muted focus-within:outline-2 focus-within:outline-accent">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-4-4" />
          </svg>
          <input
            name="q"
            defaultValue={q}
            placeholder="Tên hoặc số điện thoại"
            aria-label="Tìm khách"
            className="min-w-0 flex-1 bg-transparent text-base text-ink outline-none"
          />
        </label>
        <button className="h-11 rounded-xl bg-ink px-4 text-sm font-semibold text-white">Tìm</button>
      </form>

      <div className="grid grid-cols-2 rounded-xl bg-gray-200/70 p-1">
        <Link href={withQ("/customers")} aria-current={!debtOnly ? "true" : undefined} className={tab(!debtOnly)}>
          Tất cả
        </Link>
        <Link href={withQ("/customers?debt=1")} aria-current={debtOnly ? "true" : undefined} className={tab(debtOnly)}>
          Đang nợ
        </Link>
      </div>

      {debtOnly && customers.length > 0 && (
        <p className="text-sm text-muted">
          {customers.length} khách đang nợ, tổng <b className="text-debt">{formatVnd(totalDebt)}</b>
        </p>
      )}

      {customers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-muted">
          {q
            ? `Không có khách nào khớp “${q}”.`
            : debtOnly
              ? "Không khách nào đang nợ."
              : "Chưa có khách nào. Khách được lưu khi tạo đơn."}
        </div>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
          {customers.map((c) => (
            <li key={c.id} className="border-b border-line last:border-0">
              <Link
                href={`/customers/${c.id}`}
                className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 hover:bg-gray-50"
              >
                <div className="flex min-w-0 flex-col">
                  <b className="truncate">{c.name}</b>
                  <span className="text-sm text-muted">
                    {c.phone} · {c.orderCount} đơn
                  </span>
                </div>
                <div className="flex flex-none flex-col items-end">
                  {c.debt > 0 ? (
                    <>
                      <span className="text-xs text-muted">Còn nợ</span>
                      <b className="text-debt">{formatVnd(c.debt)}</b>
                    </>
                  ) : (
                    <span className="text-sm font-semibold text-paid">Không nợ</span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
