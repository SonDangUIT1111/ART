"use client";

import { useActionState, useState } from "react";
import { savePricesAction, type SavePricesState } from "./actions";

type Item = { key: string; label: string; unit: string; price: number };

const vnd = new Intl.NumberFormat("vi-VN");

export function PricesForm({ items }: { items: Item[] }) {
  const [state, action, pending] = useActionState<SavePricesState, FormData>(
    savePricesAction,
    null,
  );
  // Controlled so values survive React's form reset after the action.
  const [values, setValues] = useState(() =>
    Object.fromEntries(items.map((i) => [i.key, vnd.format(i.price)])),
  );
  const [dirty, setDirty] = useState(false);

  return (
    <form
      action={action}
      onSubmit={() => setDirty(false)}
      className="flex flex-col gap-4"
    >
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        {items.map((item) => (
          <label
            key={item.key}
            className="flex min-h-16 items-center justify-between gap-4 border-b border-line px-4 py-2 last:border-0"
          >
            <span className="flex flex-col">
              <span className="text-[15px] font-semibold">{item.label}</span>
              <span className="text-xs text-muted">mỗi {item.unit}</span>
            </span>
            <span className="relative w-40 flex-none">
              <input
                name={`price:${item.key}`}
                inputMode="numeric"
                value={values[item.key]}
                onChange={(e) => {
                  setValues({ ...values, [item.key]: e.target.value });
                  setDirty(true);
                }}
                onBlur={(e) => {
                  const n = Number(e.target.value.replace(/[.\s,đ]/g, ""));
                  if (Number.isInteger(n) && n >= 0) {
                    setValues((v) => ({ ...v, [item.key]: vnd.format(n) }));
                  }
                }}
                className={`h-11 w-full rounded-lg border px-3 pr-8 text-right text-base outline-accent ${
                  values[item.key] === "0" ? "border-amber-400 bg-amber-50" : "border-gray-300"
                }`}
              />
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">
                đ
              </span>
            </span>
          </label>
        ))}
      </div>

      <div className="flex items-center justify-end gap-3">
        {state?.error && (
          <p role="alert" className="text-sm text-debt">
            {state.error}
          </p>
        )}
        {state?.ok && !dirty && !pending && (
          <p role="status" className="text-sm text-paid">
            Đã lưu bảng giá.
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="h-12 rounded-xl bg-accent px-6 font-bold text-white hover:bg-accent-strong disabled:opacity-60"
        >
          {pending ? "Đang lưu…" : "Lưu bảng giá"}
        </button>
      </div>
    </form>
  );
}
