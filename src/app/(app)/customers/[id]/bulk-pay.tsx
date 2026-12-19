"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { TypeLabel } from "@/components/order-bits";
import { ui } from "@/components/ui";
import type { OrderType } from "@/lib/pricing";
import { formatVnd } from "@/lib/money";
import { payOrdersAction, type BulkPayState } from "../actions";

type UnpaidOrder = {
  id: string;
  code: string;
  type: OrderType;
  status: string;
  total: number;
  balance: number;
  createdAt: string;
  details: string;
};

const STATUS: Record<string, string> = {
  IN_PROGRESS: "Đang làm",
  DONE: "Đã xong",
  DELIVERED: "Đã giao",
};

export function BulkPay({ customerId, orders }: { customerId: string; orders: UnpaidOrder[] }) {
  const [state, action, pending] = useActionState<BulkPayState, FormData>(
    payOrdersAction.bind(null, customerId),
    null,
  );
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [method, setMethod] = useState<"CASH" | "TRANSFER">("CASH");

  // Drop ticks for orders that are no longer unpaid (e.g. after paying).
  const visible = new Set(orders.map((o) => o.id));
  const picked = orders.filter((o) => selected.has(o.id) && visible.has(o.id));
  const sum = picked.reduce((s, o) => s + o.balance, 0);
  const allPicked = picked.length === orders.length;

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  }

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Ghi nhận khách trả đủ ${picked.length} đơn, tổng ${formatVnd(sum)}?`)) {
          e.preventDefault();
        }
      }}
      className="flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-col">
          <h2 className={ui.cardTitle}>Đơn còn nợ</h2>
          <span className="text-[13px] text-muted">Tick các đơn khách trả lần này</span>
        </div>
        <button
          type="button"
          onClick={() => setSelected(allPicked ? new Set() : new Set(orders.map((o) => o.id)))}
          className={`${ui.btnSecondary} h-10 md:h-9`}
        >
          {allPicked ? "Bỏ chọn tất cả" : "Chọn tất cả"}
        </button>
      </div>

      <ul className="overflow-hidden rounded-[14px] border border-line bg-surface md:rounded-xl">
        {orders.map((o) => {
          const checked = selected.has(o.id);
          return (
            <li key={o.id} className={`flex items-stretch border-b border-line-soft last:border-0 ${checked ? "bg-accent-soft" : ""}`}>
              <label className="flex min-h-18 flex-1 cursor-pointer items-center gap-3 py-3 pl-4">
                <input
                  type="checkbox"
                  name="orderId"
                  value={o.id}
                  checked={checked}
                  onChange={() => toggle(o.id)}
                  className="size-5 flex-none accent-accent"
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex items-center gap-2 text-sm">
                    <span className="font-semibold">{o.code}</span>
                    <TypeLabel type={o.type} className="text-[13px]" />
                  </span>
                  <span className="truncate text-[13px] text-muted">
                    {o.createdAt} · {STATUS[o.status] ?? o.status} · {o.details}
                  </span>
                </span>
                <span className="flex flex-none flex-col items-end">
                  <b className="num text-sm font-semibold text-debt">{formatVnd(o.balance)}</b>
                  {o.balance !== o.total && (
                    <span className="num text-xs text-muted">/ {formatVnd(o.total)}</span>
                  )}
                </span>
              </label>
              <Link
                href={`/orders/${o.id}`}
                aria-label={`Mở đơn ${o.code}`}
                className="flex w-11 flex-none items-center justify-center text-muted hover:text-ink"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </Link>
            </li>
          );
        })}
      </ul>

      {state?.ok && picked.length === 0 && (
        <p role="status" className="rounded-xl bg-paid-soft px-3 py-2.5 text-sm font-medium text-green-800">
          Đã ghi nhận {state.ok.count} đơn, tổng {formatVnd(state.ok.amount)}.
        </p>
      )}

      {picked.length > 0 && (
        <div className="num sticky bottom-[calc(76px+env(safe-area-inset-bottom))] z-10 flex flex-col gap-3 rounded-2xl bg-ink p-4 text-white shadow-lg md:bottom-4 md:rounded-xl">
          <div className="flex items-end justify-between">
            <div className="flex flex-col">
              <span className="text-[13px] text-zinc-300">Đã chọn {picked.length} đơn · trả đủ</span>
              <b className="text-2xl font-bold tracking-tight">{formatVnd(sum)}</b>
            </div>
            <fieldset className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-700 p-1">
              <legend className="sr-only">Hình thức</legend>
              {(
                [
                  ["CASH", "Tiền mặt"],
                  ["TRANSFER", "Chuyển khoản"],
                ] as const
              ).map(([m, label]) => (
                <label
                  key={m}
                  className="flex h-9 cursor-pointer items-center justify-center rounded-[9px] px-2.5 text-[13px] font-medium text-zinc-200 has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-emerald-400"
                >
                  <input
                    type="radio"
                    name="method"
                    value={m}
                    checked={method === m}
                    onChange={() => setMethod(m)}
                    className="sr-only"
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
          {state?.error && (
            <p role="alert" className="text-sm text-red-300">
              {state.error}
            </p>
          )}
          <button
            type="submit"
            disabled={pending}
            className="h-12 rounded-xl bg-emerald-500 font-semibold text-emerald-950 hover:bg-emerald-400 disabled:opacity-60"
          >
            {pending ? "Đang ghi nhận…" : `Ghi nhận thanh toán ${formatVnd(sum)}`}
          </button>
        </div>
      )}
    </form>
  );
}
