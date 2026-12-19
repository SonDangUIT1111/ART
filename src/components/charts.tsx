"use client";

import { useState } from "react";
import { formatVnd } from "@/lib/money";

/*
 * Chart colours: reference palette slots 1–2, validated together
 * (scripts/validate_palette.js, light): CVD ΔE 26.6, normal ΔE 35.2.
 * Orange is below 3:1 on white, so every chart here ships a table view.
 */
const INCOME = "#257de0";
const EXPENSE = "#f47230";

const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

/** Rounds the axis max up to a readable step (1, 2, 5 × 10^n). */
function niceMax(value: number) {
  if (value <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(value));
  const step = [1, 2, 5, 10].find((s) => s * pow >= value)!;
  return step * pow;
}

export type SeriesPoint = { label: string; fullLabel: string; income: number; expense: number };

/** Grouped columns: income vs expense per month, one shared axis. */
export function IncomeExpenseChart({ data }: { data: SeriesPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.flatMap((d) => [d.income, d.expense])));
  const ticks = [0, max / 2, max];
  const active = hover != null ? data[hover] : null;

  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <figcaption className="text-base font-semibold">Thu chi {data.length} tháng gần nhất</figcaption>
        <div className="flex gap-4 text-[13px] text-zinc-700">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: INCOME }} />
            Thu
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ background: EXPENSE }} />
            Chi
          </span>
        </div>
      </div>

      <div className="relative flex gap-2">
        <div className="flex h-48 flex-col justify-between py-0 text-right text-[11px] text-muted" aria-hidden="true">
          {[...ticks].reverse().map((t) => (
            <span key={t} className="-translate-y-1/2 first:translate-y-0 last:translate-y-0">
              {compact.format(t)}
            </span>
          ))}
        </div>
        <div className="relative h-48 flex-1">
          {ticks.map((t) => (
            <div
              key={t}
              className="absolute inset-x-0 border-t border-dashed border-zinc-200 first:border-solid first:border-zinc-300"
              style={{ bottom: `${(t / max) * 100}%` }}
              aria-hidden="true"
            />
          ))}
          <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {data.map((d, i) => (
              <button
                key={d.fullLabel}
                type="button"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${d.fullLabel}: thu ${formatVnd(d.income)}, chi ${formatVnd(d.expense)}`}
                className={`flex h-full items-end justify-center gap-[3px] rounded-t-lg outline-accent ${hover === i ? "bg-zinc-100" : ""}`}
              >
                {(
                  [
                    [d.income, INCOME],
                    [d.expense, EXPENSE],
                  ] as const
                ).map(([v, color]) => (
                  <span
                    key={color}
                    className="w-full max-w-5 rounded-t-[4px]"
                    style={{ height: `${(v / max) * 100}%`, background: color, minHeight: v > 0 ? 2 : 0 }}
                  />
                ))}
              </button>
            ))}
          </div>
          {active && hover != null && (
            <div
              role="status"
              className="num pointer-events-none absolute -top-2 z-10 w-44 -translate-x-1/2 -translate-y-full rounded-xl border border-line bg-surface p-3 text-xs shadow-lg"
              style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}
            >
              <b className="mb-1 block text-[13px]">{active.fullLabel}</b>
              <div className="flex justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm" style={{ background: INCOME }} />
                  Thu
                </span>
                <span>{formatVnd(active.income)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm" style={{ background: EXPENSE }} />
                  Chi
                </span>
                <span>{formatVnd(active.expense)}</span>
              </div>
              <div className="mt-1 flex justify-between gap-2 border-t border-line pt-1 font-semibold">
                <span>Lãi</span>
                <span>{formatVnd(active.income - active.expense)}</span>
              </div>
            </div>
          )}
        </div>
      </div>
      <div className="ml-8 grid text-center text-xs text-muted" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
        {data.map((d, i) => (
          <span key={d.fullLabel} className={i === data.length - 1 ? "font-semibold text-ink" : ""}>
            {d.label}
          </span>
        ))}
      </div>

      <details className="text-sm">
        <summary className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-line px-3 text-[13px] font-semibold text-ink hover:bg-zinc-50">Xem dạng bảng</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="num w-full min-w-80 text-left">
            <thead>
              <tr className="text-xs text-muted">
                <th scope="col" className="py-1.5 font-semibold">Tháng</th>
                <th scope="col" className="py-1.5 text-right font-semibold">Thu</th>
                <th scope="col" className="py-1.5 text-right font-semibold">Chi</th>
                <th scope="col" className="py-1.5 text-right font-semibold">Lãi</th>
              </tr>
            </thead>
            <tbody>
              {data.map((d) => (
                <tr key={d.fullLabel} className="border-t border-line-soft">
                  <th scope="row" className="py-1.5 font-normal">{d.fullLabel}</th>
                  <td className="py-1.5 text-right tabular-nums">{formatVnd(d.income)}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatVnd(d.expense)}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatVnd(d.income - d.expense)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/**
 * Horizontal bars for one series (magnitude only, single hue, no legend).
 * Every bar carries its name and value as text, so colour never carries meaning.
 */
export function BarList({
  title,
  rows,
  color = INCOME,
  empty,
}: {
  title: string;
  rows: { label: string; value: number; sub?: string }[];
  color?: string;
  empty: string;
}) {
  const sorted = [...rows].filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const max = sorted[0]?.value ?? 0;
  const total = sorted.reduce((s, r) => s + r.value, 0);

  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="text-base font-semibold">{title}</figcaption>
      {sorted.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {sorted.map((r) => (
            <li key={r.label} className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span>
                  {r.label}
                  {r.sub && <span className="text-muted"> · {r.sub}</span>}
                </span>
                <span className="num flex-none font-semibold">
                  {formatVnd(r.value)}
                  <span className="ml-1.5 font-normal text-muted">{Math.round((r.value / total) * 100)}%</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-100" aria-hidden="true">
                <div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
