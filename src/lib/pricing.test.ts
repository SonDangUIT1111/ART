import { describe, expect, it } from "vitest";
import {
  PRICE_KEYS,
  PricingError,
  calculateOrder,
  orderBalance,
  signboardPriceKey,
  type PriceTable,
} from "./pricing";

// Test fixture prices, not the shop's real prices.
const table: PriceTable = {
  [PRICE_KEYS.decal]: 100_000,
  [PRICE_KEYS.banner]: 70_000,
  [PRICE_KEYS.signBat1Face]: 180_000,
  [PRICE_KEYS.signBat2Face]: 250_000,
  [PRICE_KEYS.signTole1Face]: 450_000,
  [PRICE_KEYS.signTole2Face1Layer]: 550_000,
  [PRICE_KEYS.signTole2Face2Layer]: 650_000,
  [PRICE_KEYS.signFooter]: 150_000,
  [PRICE_KEYS.signDelivery]: 100_000,
};

const sign = {
  material: "TOLE" as const,
  faces: 2 as const,
  toleLayers: 1 as const,
  hasFooter: false,
  hasDelivery: false,
};

describe("calculateOrder – decal & banner", () => {
  it("prices width × height × unit price × quantity", () => {
    const r = calculateOrder(
      { type: "DECAL", widthCm: 120, heightCm: 60, quantity: 4 },
      table,
    );
    expect(r.priceKey).toBe(PRICE_KEYS.decal);
    expect(r.areaM2).toBeCloseTo(0.72);
    expect(r.base).toBe(288_000);
    expect(r.total).toBe(288_000);
  });

  it("uses the banner key for banners and applies discount", () => {
    const r = calculateOrder(
      { type: "BANNER", widthCm: 400, heightCm: 80, quantity: 2, discount: 8_000 },
      table,
    );
    expect(r.unitPrice).toBe(70_000);
    expect(r.subtotal).toBe(448_000);
    expect(r.total).toBe(440_000);
  });

  it("rounds once to the nearest đồng", () => {
    const r = calculateOrder(
      { type: "DECAL", widthCm: 33, heightCm: 33, quantity: 1 },
      { [PRICE_KEYS.decal]: 99_999 },
    );
    // 0.1089 m² × 99 999 = 10 889.89
    expect(r.base).toBe(10_890);
  });
});

describe("calculateOrder – signboard", () => {
  it("adds footer, delivery and extra cost", () => {
    const r = calculateOrder(
      {
        type: "SIGNBOARD",
        widthCm: 300,
        heightCm: 80,
        quantity: 1,
        extraCost: 860_000,
        options: { ...sign, hasFooter: true, hasDelivery: true },
      },
      table,
    );
    expect(r.priceKey).toBe(PRICE_KEYS.signTole2Face1Layer);
    expect(r.base).toBe(1_320_000);
    expect(r.footer).toBe(150_000);
    expect(r.delivery).toBe(100_000);
    expect(r.subtotal).toBe(2_430_000);
    expect(r.total).toBe(2_430_000);
  });

  it("does not charge footer or delivery when unchecked", () => {
    const r = calculateOrder(
      { type: "SIGNBOARD", widthCm: 100, heightCm: 100, quantity: 1, options: sign },
      table,
    );
    expect(r.footer).toBe(0);
    expect(r.delivery).toBe(0);
    expect(r.total).toBe(550_000);
  });

  it("errors when a needed price is missing from the table", () => {
    expect(() =>
      calculateOrder(
        {
          type: "SIGNBOARD",
          widthCm: 100,
          heightCm: 100,
          quantity: 1,
          options: { ...sign, hasFooter: true },
        },
        { [PRICE_KEYS.signTole2Face1Layer]: 1 },
      ),
    ).toThrow(PricingError);
  });
});

describe("signboardPriceKey", () => {
  it.each([
    [{ material: "BAT", faces: 1, toleLayers: 1 }, PRICE_KEYS.signBat1Face],
    [{ material: "BAT", faces: 2, toleLayers: 1 }, PRICE_KEYS.signBat2Face],
    [{ material: "TOLE", faces: 1, toleLayers: 1 }, PRICE_KEYS.signTole1Face],
    [{ material: "TOLE", faces: 2, toleLayers: 1 }, PRICE_KEYS.signTole2Face1Layer],
    [{ material: "TOLE", faces: 2, toleLayers: 2 }, PRICE_KEYS.signTole2Face2Layer],
  ] as const)("%o → %s", (o, key) => {
    expect(
      signboardPriceKey({ ...o, hasFooter: false, hasDelivery: false }),
    ).toBe(key);
  });

  // The old app silently used price 1 for this combination.
  it("rejects one-faced tole with 2 layers", () => {
    expect(() =>
      signboardPriceKey({ ...sign, faces: 1, toleLayers: 2 }),
    ).toThrow(PricingError);
  });
});

describe("calculateOrder – other & validation", () => {
  it("prices OTHER as unit price × quantity", () => {
    const r = calculateOrder(
      { type: "OTHER", unitPrice: 1_500, quantity: 500 },
      {},
    );
    expect(r.priceKey).toBeNull();
    expect(r.areaM2).toBeNull();
    expect(r.total).toBe(750_000);
  });

  it("rejects discount larger than subtotal", () => {
    expect(() =>
      calculateOrder({ type: "OTHER", unitPrice: 10, quantity: 1, discount: 11 }, {}),
    ).toThrow(/Giảm giá/);
  });

  it("rejects zero size and zero quantity", () => {
    expect(() =>
      calculateOrder({ type: "DECAL", widthCm: 0, heightCm: 10, quantity: 1 }, table),
    ).toThrow(PricingError);
    expect(() =>
      calculateOrder({ type: "DECAL", widthCm: 10, heightCm: 10, quantity: 0 }, table),
    ).toThrow(PricingError);
  });
});

describe("orderBalance", () => {
  it("subtracts all payments, including deposits", () => {
    expect(
      orderBalance({
        total: 2_430_000,
        status: "IN_PROGRESS",
        payments: [{ amount: 1_000_000 }],
      }),
    ).toBe(1_430_000);
  });

  it("is zero for cancelled orders", () => {
    expect(
      orderBalance({ total: 500_000, status: "CANCELLED", payments: [] }),
    ).toBe(0);
  });
});
