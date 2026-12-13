import { describe, expect, it } from "vitest";
import { compareMonths, formatMonthParam, monthOf, monthRange, parseMonth, shiftMonth } from "./month";

describe("month helpers (Vietnam time)", () => {
  it("parses and formats the ?m= param", () => {
    expect(parseMonth("2026-12")).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("2026-13")).toBeNull();
    expect(parseMonth("2026-1")).toBeNull();
    expect(parseMonth(undefined)).toBeNull();
    expect(formatMonthParam({ year: 2027, month: 1 })).toBe("2027-01");
  });

  it("uses the Vietnam calendar day at month edges", () => {
    // 30/11 17:00 UTC is already 1/12 00:00 in Vietnam.
    expect(monthOf(new Date("2026-11-30T17:00:00Z"))).toEqual({ year: 2026, month: 12 });
    expect(monthOf(new Date("2026-11-30T16:59:59Z"))).toEqual({ year: 2026, month: 11 });
  });

  it("returns the month as [start, end) UTC instants", () => {
    const { start, end } = monthRange({ year: 2026, month: 12 });
    expect(start.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-31T17:00:00.000Z");
  });

  it("shifts across years", () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 2 }, -5)).toEqual({ year: 2025, month: 9 });
    expect(compareMonths({ year: 2026, month: 1 }, { year: 2025, month: 12 })).toBe(1);
  });
});
