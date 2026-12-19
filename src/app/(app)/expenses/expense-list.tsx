"use client";

import { useActionState, useState, useTransition } from "react";
import {
  CATEGORY_CHIP,
  CATEGORY_SHORT,
  EXPENSE_CATEGORIES,
  type ExpenseCategory,
} from "@/lib/expenses";
import { ui } from "@/components/ui";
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
            className={`${ui.btnPrimary} h-12 md:h-10 md:self-start`}
          >
            <span aria-hidden="true" className="text-lg leading-none">+</span>
            Thêm khoản chi
          </button>
        ))}

      {expenses.length === 0 ? (
        <p className={ui.empty}>
          Chưa có khoản chi nào trong tháng này.
        </p>
      ) : (
        <ul className="overflow-hidden rounded-[14px] border border-line bg-surface md:rounded-xl">
          {expenses.map((e) =>
            editing === e.id ? (
              <li key={e.id} className="border-b border-line-soft p-3 last:border-0">
                <ExpenseForm expense={e} onClose={() => setEditing(null)} />
              </li>
            ) : (
              <li key={e.id} className="flex min-h-[68px] items-center gap-2 border-b border-line-soft py-2 pr-2 pl-4 last:border-0">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate font-medium">{e.note}</span>
                  <span className="flex items-center gap-2 text-[13px] text-muted">
                    <span className={`inline-flex h-[22px] items-center rounded-full px-2 text-xs font-semibold ${CATEGORY_CHIP[e.category]}`}>
                      {CATEGORY_SHORT[e.category]}
                    </span>
                    {dateFmt.format(new Date(e.spentAt))}
                  </span>
                </div>
                <b className="num flex-none font-semibold">{formatVnd(e.amount)}</b>
                <button
                  type="button"
                  onClick={() => setEditing(e.id)}
                  aria-label={`Sửa khoản chi ${e.note}`}
                  className="flex size-10 flex-none items-center justify-center rounded-lg text-muted hover:bg-zinc-100 hover:text-ink"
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
                  className="flex size-10 flex-none items-center justify-center rounded-lg text-muted hover:bg-debt-soft hover:text-debt disabled:opacity-50"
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
    <form action={action} className="flex flex-col gap-3 rounded-xl border border-line bg-zinc-50 p-3 md:p-4">
      <label className={ui.label}>
        Nội dung
        <input
          name="note"
          autoFocus
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Nhập 2 cuộn bạt 3m2"
          className={ui.input}
        />
      </label>
      <label className={ui.label}>
        Số tiền
        <span className="relative md:max-w-60">
          <input
            name="amount"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${ui.input} num pr-8 text-right`}
          />
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm font-normal text-muted">đ</span>
        </span>
      </label>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">Nhóm</legend>
        <div className="flex flex-wrap gap-1.5">
          {EXPENSE_CATEGORIES.map((c) => (
            <label
              key={c}
              className="flex h-10 cursor-pointer items-center rounded-full border border-line bg-surface px-3.5 text-sm font-medium text-zinc-700 has-checked:border-ink has-checked:bg-ink has-checked:font-semibold has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-accent md:h-9 md:text-[13px]"
            >
              <input
                type="radio"
                name="category"
                value={c}
                checked={category === c}
                onChange={() => setCategory(c)}
                className="sr-only"
              />
              {CATEGORY_SHORT[c]}
            </label>
          ))}
        </div>
      </fieldset>
      {state?.error && (
        <p role="alert" className="text-sm text-debt">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="button" onClick={onClose} className={`${ui.btnSecondary} flex-1`}>
          Huỷ
        </button>
        <button
          type="submit"
          disabled={pending}
          className={`${ui.btnPrimary} flex-[2]`}
        >
          {pending ? "Đang lưu…" : expense ? "Lưu thay đổi" : "Thêm khoản chi"}
        </button>
      </div>
    </form>
  );
}
