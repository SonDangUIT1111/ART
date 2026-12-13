"use client";

import { useActionState, useState, useTransition } from "react";
import {
  CATEGORY_LABEL,
  CATEGORY_SHORT,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "@/lib/expenses";
import { formatVnd } from "@/lib/money";
import { deleteExpenseAction, saveExpenseAction, type ExpenseState } from "./actions";

type Expense = {
  id: string;
  note: string;
  amount: number;
  category: ExpenseCategory;
  spentAt: string;
};

const dateFmt = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});
const vnd = new Intl.NumberFormat("vi-VN");

export function ExpenseList({ expenses, canAdd }: { expenses: Expense[]; canAdd: boolean }) {
  // null = closed, "new" = adding, otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, startDelete] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      {canAdd &&
        (editing === "new" ? (
          <ExpenseForm key="new" onClose={() => setEditing(null)} />
        ) : (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-accent font-bold text-white hover:bg-accent-strong"
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Thêm khoản chi
          </button>
        ))}

      {expenses.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-gray-300 p-8 text-center text-sm text-muted">
          Chưa có khoản chi nào trong tháng này.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-2xl border border-line bg-surface">
          {expenses.map((e) =>
            editing === e.id ? (
              <li key={e.id} className="border-b border-line p-3 last:border-0">
                <ExpenseForm expense={e} onClose={() => setEditing(null)} />
              </li>
            ) : (
              <li key={e.id} className="flex min-h-16 items-center gap-2 border-b border-line py-2 pr-2 pl-4 last:border-0">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-semibold">{e.note}</span>
                  <span className="text-xs text-muted">
                    {CATEGORY_SHORT[e.category]} · {dateFmt.format(new Date(e.spentAt))}
                  </span>
                </div>
                <b className="flex-none tabular-nums">{formatVnd(e.amount)}</b>
                <button
                  type="button"
                  onClick={() => setEditing(e.id)}
                  aria-label={`Sửa khoản chi ${e.note}`}
                  className="flex size-10 flex-none items-center justify-center rounded-lg text-muted hover:bg-gray-100 hover:text-ink"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 20h4L19 9l-4-4L4 16z" />
                  </svg>
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => {
                    if (!confirm(`Xoá khoản chi "${e.note}" (${formatVnd(e.amount)})?`)) return;
                    startDelete(async () => {
                      await deleteExpenseAction(e.id);
                    });
                  }}
                  aria-label={`Xoá khoản chi ${e.note}`}
                  className="flex size-10 flex-none items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-debt disabled:opacity-50"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                  </svg>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      {!canAdd && (
        <p className="text-xs text-muted">Khoản chi mới luôn được ghi vào tháng hiện tại.</p>
      )}
    </div>
  );
}

function ExpenseForm({ expense, onClose }: { expense?: Expense; onClose: () => void }) {
  const [state, action, pending] = useActionState<ExpenseState, FormData>(async (prev, fd) => {
    const result = await saveExpenseAction(expense?.id ?? null, prev, fd);
    if (result?.ok) onClose();
    return result;
  }, null);
  const [note, setNote] = useState(expense?.note ?? "");
  const [amount, setAmount] = useState(expense ? vnd.format(expense.amount) : "");
  const [category, setCategory] = useState<ExpenseCategory>(expense?.category ?? "MATERIAL");

  return (
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-line bg-canvas p-3">
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
        Nội dung
        <input
          name="note"
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nhập 2 cuộn bạt 3m2"
          className="h-11 rounded-lg border border-gray-300 bg-surface px-3 text-base font-normal outline-accent"
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
          Số tiền
          <span className="relative">
            <input
              name="amount"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-11 w-full rounded-lg border border-gray-300 bg-surface px-3 pr-8 text-right text-base font-normal outline-accent"
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-normal text-muted">đ</span>
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
          Nhóm
          <select
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
            className="h-11 rounded-lg border border-gray-300 bg-surface px-2 text-base font-normal outline-accent"
          >
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      {state?.error && (
        <p role="alert" className="text-sm text-debt">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className="h-11 flex-1 rounded-xl border border-gray-300 bg-surface text-sm font-semibold">
          Huỷ
        </button>
        <button
          type="submit"
          disabled={pending}
          className="h-11 flex-[2] rounded-xl bg-accent font-bold text-white hover:bg-accent-strong disabled:opacity-60"
        >
          {pending ? "Đang lưu…" : expense ? "Lưu thay đổi" : "Thêm khoản chi"}
        </button>
      </div>
    </form>
  );
}
