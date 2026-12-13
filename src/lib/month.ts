/**
 * Calendar months in Vietnam time (UTC+7, no daylight saving).
 * Stats group money by the shop's local month, not the server's UTC month.
 */

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export type Month = { year: number; month: number }; // month: 1–12

/** "2026-12" → { year: 2026, month: 12 }; null if malformed or out of range. */
export function parseMonth(value: string | undefined | null): Month | null {
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? "");
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (month < 1 || month > 12 || year < 2000 || year > 2100) return null;
  return { year, month };
}

export function formatMonthParam({ year, month }: Month): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

/** The Vietnam-time month that contains `now`. */
export function monthOf(now: Date): Month {
  const local = new Date(now.getTime() + VN_OFFSET_MS);
  return { year: local.getUTCFullYear(), month: local.getUTCMonth() + 1 };
}

export function shiftMonth({ year, month }: Month, delta: number): Month {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** [start, end) of the month as UTC instants, for querying timestamps. */
export function monthRange({ year, month }: Month): { start: Date; end: Date } {
  const start = new Date(Date.UTC(year, month - 1, 1) - VN_OFFSET_MS);
  const end = new Date(Date.UTC(year, month, 1) - VN_OFFSET_MS);
  return { start, end };
}

export function monthLabel({ year, month }: Month): string {
  return `Tháng ${month}/${year}`;
}

export function shortMonthLabel({ month }: Month): string {
  return `T${month}`;
}

export function compareMonths(a: Month, b: Month): number {
  return a.year * 12 + a.month - (b.year * 12 + b.month);
}
