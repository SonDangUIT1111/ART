"use client";

import { useActionState, useState } from "react";
import { ui } from "@/components/ui";
import { formatVnd } from "@/lib/money";
import { PRICE_KEYS } from "@/lib/pricing";
import { savePricesAction, type SavePricesState } from "./actions";

type Item = { key: string; label: string; unit: string; price: number };

const vnd = new Intl.NumberFormat("vi-VN");

const GROUPS: { title: string; match: (key: string) => boolean }[] = [
  { title: "Bảng hiệu", match: (k) => k.startsWith("sign_") && k.endsWith("_m2") },
  { title: "Phụ phí bảng hiệu", match: (k) => k === PRICE_KEYS.signFooter || k === PRICE_KEYS.signDelivery },
  { title: "Decal và băng rôn", match: (k) => k === PRICE_KEYS.decal || k === PRICE_KEYS.banner },
];

function parse(text: string): number | null {
  const n = Number(text.replace(/[.\s,đ]/g, ""));
  return Number.isInteger(n) && n >= 0 ? n : null;
}

export function PricesForm({ items }: { items: Item[] }) {
  const [state, action, pending] = useActionState<SavePricesState, FormData>(savePricesAction, null);
  // Controlled so values survive React's form reset after the action.
  const [values, setValues] = useState(() => Object.fromEntries(items.map((i) => [i.key, vnd.format(i.price)])));

  const dirtyKeys = items.filter((i) => parse(values[i.key]) !== i.price).map((i) => i.key);
  const dirty = dirtyKeys.length > 0;

  const grouped = GROUPS.map((g) => ({ title: g.title, items: items.filter((i) => g.match(i.key)) }));
  const rest = items.filter((i) => !GROUPS.some((g) => g.match(i.key)));
  if (rest.length) grouped.push({ title: "Khác", items: rest });

  // Example: tole 2 faces 1 layer, 3 × 0,8 m, with footer and delivery.
  const price = (k: string) => parse(values[k] ?? "") ?? 0;
  const unit = price(PRICE_KEYS.signTole2Face1Layer);
  const base = Math.round(2.4 * unit);
  const footer = price(PRICE_KEYS.signFooter);
  const delivery = price(PRICE_KEYS.signDelivery);

  return (
    <form action={action} className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4">
        {grouped.map((g) =>
          g.items.length === 0 ? null : (
            <section key={g.title} className="overflow-hidden rounded-[14px] border border-line bg-surface md:rounded-xl">
              <h2 className="border-b border-line-soft px-4 pt-3.5 pb-2.5 text-base font-semibold md:bg-zinc-50 md:py-3 md:text-sm">
                {g.title}
              </h2>
              {g.items.map((item) => {
                const changed = dirtyKeys.includes(item.key);
                const zero = values[item.key] === "0";
                return (
                  <label
                    key={item.key}
                    className="flex min-h-16 items-center justify-between gap-4 border-b border-line-soft px-4 py-2 last:border-0 md:min-h-14"
                  >
                    <span className="flex flex-col leading-snug">
                      <span className="font-medium">{item.label}</span>
                      <span className="text-[13px] text-muted">
                        mỗi {item.unit}
                        {changed && <span className="text-accent-strong"> · trước {formatVnd(item.price)}</span>}
                      </span>
                    </span>
                    <span className="relative w-40 flex-none">
                      <input
                        name={`price:${item.key}`}
                        inputMode="numeric"
                        value={values[item.key]}
                        onChange={(e) => setValues({ ...values, [item.key]: e.target.value })}
                        onBlur={(e) => {
                          const n = parse(e.target.value);
                          if (n != null) setValues((v) => ({ ...v, [item.key]: vnd.format(n) }));
                        }}
                        className={`num h-12 w-full rounded-xl border px-3 pr-8 text-right text-base outline-accent md:h-10 md:rounded-[10px] md:text-sm ${
                          changed
                            ? "border-accent bg-accent-soft"
                            : zero
                              ? "border-amber-400 bg-amber-50"
                              : "border-zinc-300 bg-surface"
                        }`}
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted">đ</span>
                    </span>
                  </label>
                );
              })}
            </section>
          ),
        )}
      </div>

      <div className="flex flex-col gap-4 lg:sticky lg:top-4">
        <section className="num flex flex-col gap-2.5 rounded-[14px] border border-emerald-200 bg-accent-soft p-4 text-emerald-950 md:rounded-xl">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-base font-semibold">Thử với một đơn mẫu</h2>
            <span className="text-[13px] text-emerald-800">
              Bảng tole 2 mặt 1 lớp, 3 × 0,8 m, có chân bảng và giao hàng
            </span>
          </div>
          <div className="flex flex-col gap-1.5 text-sm">
            <div className="flex justify-between gap-2">
              <span>2,4 m² × {formatVnd(unit)}</span>
              <span>{formatVnd(base)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Chân bảng</span>
              <span>+{formatVnd(footer)}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Giao hàng</span>
              <span>+{formatVnd(delivery)}</span>
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-2 border-t border-dashed border-emerald-300 pt-2.5">
            <span className="text-[13px] text-emerald-800">Thành tiền</span>
            <b className="text-xl font-bold tracking-tight">{formatVnd(base + footer + delivery)}</b>
          </div>
        </section>

        <div className="sticky bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 -mx-4 flex items-center gap-2 border-t border-line bg-surface px-4 py-2.5 md:static md:mx-0 md:rounded-xl md:border md:p-3">
          <span role="status" className={`flex-1 text-[13px] font-medium ${state?.error ? "text-debt" : dirty ? "text-accent-strong" : "text-muted"}`}>
            {state?.error
              ? state.error
              : dirty
                ? `${dirtyKeys.length} mục chưa lưu`
                : state?.ok && !pending
                  ? "Đã lưu bảng giá"
                  : "Không có thay đổi"}
          </span>
          <button
            type="button"
            disabled={!dirty || pending}
            onClick={() => setValues(Object.fromEntries(items.map((i) => [i.key, vnd.format(i.price)])))}
            className={ui.btnSecondary}
          >
            Huỷ
          </button>
          <button type="submit" disabled={!dirty || pending} className={ui.btnPrimary}>
            {pending ? "Đang lưu…" : "Lưu giá"}
          </button>
        </div>
      </div>
    </form>
  );
}
