"use client";

import { useActionState, useState, useTransition } from "react";
import { ui } from "@/components/ui";
import { formatVnd } from "@/lib/money";
import {
  deletePaymentAction,
  recordPaymentAction,
  type PaymentState,
} from "../actions";

export type PaymentRow = {
  id: string;
  amount: number;
  kind: "DEPOSIT" | "PAYMENT";
  method: "CASH" | "TRANSFER";
  paidAt: string;
  note: string | null;
  batchId: string | null;
};

const KIND = { DEPOSIT: "Đặt cọc", PAYMENT: "Thanh toán" } as const;
const METHOD = { CASH: "Tiền mặt", TRANSFER: "Chuyển khoản" } as const;

const dateTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

const vnd = new Intl.NumberFormat("vi-VN");

export function PaymentsPanel({
  orderId,
  payments,
  balance,
  cancelled,
}: {
  orderId: string;
  payments: PaymentRow[];
  balance: number;
  cancelled: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-3">
      {payments.length > 0 ? (
        <ul className="border-t border-line-soft">
          {payments.map((p) => (
            <li key={p.id} className="flex min-h-14 items-center gap-3 border-b border-line-soft py-2 last:border-0">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium">
                  {KIND[p.kind]}
                  {p.batchId && <span className="font-normal text-muted"> · trả gộp</span>}
                </span>
                <span className="truncate text-xs text-muted">
                  {dateTime.format(new Date(p.paidAt))} · {METHOD[p.method]}
                  {p.note ? ` · ${p.note}` : ""}
                </span>
              </div>
              <b className="num text-sm font-semibold">{formatVnd(p.amount)}</b>
              <button
                type="button"
                disabled={deleting}
                aria-label={`Xoá khoản ${KIND[p.kind].toLowerCase()} ${formatVnd(p.amount)}`}
                onClick={() => {
                  if (!confirm(`Xoá khoản ${formatVnd(p.amount)}? Chỉ làm khi ghi nhầm.`)) return;
                  setDeleteError(null);
                  startDelete(async () => {
                    const res = await deletePaymentAction(p.id);
                    if (res?.error) setDeleteError(res.error);
                  });
                }}
                className="flex size-10 flex-none items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-debt disabled:opacity-50"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Chưa có khoản thanh toán nào.</p>
      )}
      {deleteError && (
        <p role="alert" className="text-sm text-debt">
          {deleteError}
        </p>
      )}

      {!cancelled && balance > 0 &&
        (open ? (
          <PaymentForm orderId={orderId} balance={balance} onDone={() => setOpen(false)} />
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`${ui.btnPrimary} h-12 md:h-11`}
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Ghi nhận thanh toán
          </button>
        ))}
    </div>
  );
}

function PaymentForm({
  orderId,
  balance,
  onDone,
}: {
  orderId: string;
  balance: number;
  onDone: () => void;
}) {
  const [state, action, pending] = useActionState<PaymentState, FormData>(async (prev, fd) => {
    const result = await recordPaymentAction(orderId, prev, fd);
    if (result?.ok) onDone();
    return result;
  }, null);
  const [amount, setAmount] = useState(vnd.format(balance));
  const [method, setMethod] = useState<"CASH" | "TRANSFER">("CASH");
  const [note, setNote] = useState("");

  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-line bg-zinc-50 p-3">
      <label className={ui.label}>
        Số tiền
        <div className="relative">
          <input
            name="amount"
            inputMode="numeric"
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${ui.input} num pr-8 text-right`}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-normal text-muted">
            đ
          </span>
        </div>
        <span className="flex gap-2 text-xs font-normal">
          <button type="button" onClick={() => setAmount(vnd.format(balance))} className="rounded-lg bg-surface px-2.5 py-1.5 font-semibold text-accent ring-1 ring-line hover:bg-accent-soft">
            Trả đủ {formatVnd(balance)}
          </button>
        </span>
      </label>

      <fieldset className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-200/70 p-1">
        <legend className="mb-1.5 text-sm font-medium">Hình thức</legend>
        {(["CASH", "TRANSFER"] as const).map((m) => (
          <label
            key={m}
            className="flex h-10 cursor-pointer items-center justify-center rounded-[9px] text-sm font-medium text-muted has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name="method"
              value={m}
              checked={method === m}
              onChange={() => setMethod(m)}
              className="sr-only"
            />
            {METHOD[m]}
          </label>
        ))}
      </fieldset>

      <label className={ui.label}>
        Ghi chú (không bắt buộc)
        <input
          name="note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={ui.input}
        />
      </label>

      {state?.error && (
        <p role="alert" className="text-sm text-debt">
          {state.error}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          onClick={onDone}
          className={`${ui.btnSecondary} flex-1`}
        >
          Huỷ
        </button>
        <button
          type="submit"
          disabled={pending}
          className={`${ui.btnPrimary} flex-[2]`}
        >
          {pending ? "Đang lưu…" : "Lưu thanh toán"}
        </button>
      </div>
    </form>
  );
}
