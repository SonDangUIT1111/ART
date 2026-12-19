"use client";

import { useActionState, useState } from "react";
import { ui } from "@/components/ui";
import { updateCustomerAction, type CustomerState } from "../actions";

export function CustomerEdit({
  customerId,
  name: initialName,
  note: initialNote,
}: {
  customerId: string;
  name: string;
  note: string;
}) {
  const [state, action, pending] = useActionState<CustomerState, FormData>(
    updateCustomerAction.bind(null, customerId),
    null,
  );
  // The state object current when the dialog was opened; undefined = closed.
  // A newer successful state means the save worked, so the dialog closes.
  const [openedWith, setOpenedWith] = useState<CustomerState | undefined>(undefined);
  const open = openedWith !== undefined && !(state?.ok && state !== openedWith);
  const setOpen = (v: boolean) => setOpenedWith(v ? state : undefined);
  const [name, setName] = useState(initialName);
  const [note, setNote] = useState(initialNote);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setName(initialName);
          setNote(initialNote);
          setOpen(true);
        }}
        className={`${ui.btnSecondary} flex-none`}
      >
        Sửa
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-customer-title"
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
    >
      <form action={action} className="flex w-full max-w-md flex-col gap-4 rounded-t-2xl bg-surface p-5 pb-[calc(20px+env(safe-area-inset-bottom))] sm:rounded-xl sm:pb-5">
        <h2 id="edit-customer-title" className="text-lg font-semibold">
          Sửa thông tin khách
        </h2>
        <label className={ui.label}>
          Tên khách
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={ui.input}
          />
        </label>
        <label className={ui.label}>
          Ghi chú
          <textarea
            name="note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Địa chỉ, người liên hệ…"
            className="rounded-xl border border-zinc-300 px-3.5 py-2.5 text-base outline-accent placeholder:text-zinc-400 md:rounded-[10px] md:text-sm"
          />
        </label>
        <p className="text-xs text-muted">Số điện thoại dùng để nhận ra khách nên không sửa ở đây.</p>
        {state?.error && (
          <p role="alert" className="text-sm text-debt">
            {state.error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className={`${ui.btnSecondary} flex-1`}
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={pending}
            className={`${ui.btnPrimary} flex-[2]`}
          >
            {pending ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </form>
    </div>
  );
}
