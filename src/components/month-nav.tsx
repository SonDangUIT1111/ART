import Link from "next/link";
import {
  compareMonths,
  formatMonthParam,
  monthLabel,
  shiftMonth,
  type Month,
} from "@/lib/month";

/** Prev / current / next month switcher that writes ?m=YYYY-MM. */
export function MonthNav({ month, current, path }: { month: Month; current: Month; path: string }) {
  const prev = shiftMonth(month, -1);
  const next = shiftMonth(month, 1);
  const hasNext = compareMonths(next, current) <= 0;
  const href = (m: Month) => `${path}?m=${formatMonthParam(m)}`;
  const btn =
    "flex size-11 items-center justify-center rounded-[10px] text-ink hover:bg-zinc-100 md:size-9";

  return (
    <div className="flex items-center justify-between gap-1 rounded-[14px] border border-line bg-surface p-1 md:rounded-xl">
      <Link href={href(prev)} aria-label={`Xem ${monthLabel(prev)}`} className={btn}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 6l-6 6 6 6" />
        </svg>
      </Link>
      <span className="min-w-32 text-center text-[15px] font-semibold md:text-sm">{monthLabel(month)}</span>
      {hasNext ? (
        <Link href={href(next)} aria-label={`Xem ${monthLabel(next)}`} className={btn}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </Link>
      ) : (
        <span className={`${btn} text-zinc-300 hover:bg-transparent`} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </span>
      )}
    </div>
  );
}

/** Reads ?m=, falling back to the current month; never later than the current month. */
export function resolveMonth(
  raw: string | string[] | undefined,
  current: Month,
  parse: (v: string | undefined) => Month | null,
): Month {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const m = parse(value);
  return m && compareMonths(m, current) <= 0 ? m : current;
}
