"use client";

import { useActionState, useState } from "react";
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
        className="h-10 flex-none rounded-lg border border-gray-300 px-3 text-sm font-semibold hover:bg-gray-50"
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
      <form action={action} className="flex w-full max-w-md flex-col gap-4 rounded-t-2xl bg-surface p-5 sm:rounded-2xl">
        <h2 id="edit-customer-title" className="text-lg font-bold">
          Sửa thông tin khách
        </h2>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
          Tên khách
          <input
            name="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 rounded-lg border border-gray-300 px-3 text-base font-normal outline-accent"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-gray-700">
          Ghi chú
          <textarea
            name="note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Địa chỉ, người liên hệ…"
            className="rounded-lg border border-gray-300 px-3 py-2 text-base font-normal outline-accent"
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
            className="h-11 flex-1 rounded-xl border border-gray-300 text-sm font-semibold"
          >
            Huỷ
          </button>
          <button
            type="submit"
            disabled={pending}
            className="h-11 flex-[2] rounded-xl bg-accent font-bold text-white disabled:opacity-60"
          >
            {pending ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
      </form>
    </div>
  );
}
