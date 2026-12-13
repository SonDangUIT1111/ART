import { describe, expect, it } from "vitest";
import {
  canTransition,
  describeSignboard,
  formatSize,
  nextStep,
  normalizePhone,
} from "./orders";

describe("status flow", () => {
  it("moves forward step by step", () => {
    expect(nextStep("IN_PROGRESS")).toBe("DONE");
    expect(nextStep("DONE")).toBe("DELIVERED");
    expect(nextStep("DELIVERED")).toBeNull();
    expect(nextStep("CANCELLED")).toBeNull();
  });

  it("allows one step back, cancel before delivery and reopening", () => {
    expect(canTransition("DONE", "IN_PROGRESS")).toBe(true);
    expect(canTransition("DELIVERED", "DONE")).toBe(true);
    expect(canTransition("IN_PROGRESS", "CANCELLED")).toBe(true);
    expect(canTransition("CANCELLED", "IN_PROGRESS")).toBe(true);
  });

  it("rejects skipping steps and cancelling delivered orders", () => {
    expect(canTransition("IN_PROGRESS", "DELIVERED")).toBe(false);
    expect(canTransition("DELIVERED", "CANCELLED")).toBe(false);
    expect(canTransition("DELIVERED", "IN_PROGRESS")).toBe(false);
  });
});

describe("formatting", () => {
  it("formats sizes in metres with a comma", () => {
    expect(formatSize({ widthCm: 300, heightCm: 80, quantity: 1 })).toBe("3 × 0,8 m");
    expect(formatSize({ widthCm: 120, heightCm: 60, quantity: 4 })).toBe("1,2 × 0,6 m × 4");
    expect(formatSize({ widthCm: null, heightCm: null, quantity: 500 })).toBe("500 cái");
  });

  it("describes signboard options", () => {
    expect(
      describeSignboard({ material: "TOLE", faces: 2, toleLayers: 1, hasFooter: true, hasDelivery: false }),
    ).toBe("Tole · 2 mặt · 1 lớp · chân bảng");
    expect(describeSignboard({ material: "BAT", faces: 1 })).toBe("Bạt · 1 mặt");
    expect(describeSignboard(null)).toBeNull();
  });

  it("normalizes phone numbers", () => {
    expect(normalizePhone("0903 456.789")).toBe("0903456789");
  });
});
