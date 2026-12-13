/**
 * Order pricing for ThaiSonArt.
 *
 * Pure functions only: the same code computes the live preview in the form
 * and the stored amounts on the server. All money is integer VND, sizes are cm.
 */

export const ORDER_TYPES = ["DECAL", "BANNER", "SIGNBOARD", "OTHER"] as const;
export type OrderType = (typeof ORDER_TYPES)[number];

export const PRICE_KEYS = {
  decal: "decal_m2",
  banner: "banner_m2",
  signBat1Face: "sign_bat_1face_m2",
  signBat2Face: "sign_bat_2face_m2",
  signTole1Face: "sign_tole_1face_m2",
  signTole2Face1Layer: "sign_tole_2face_1layer_m2",
  signTole2Face2Layer: "sign_tole_2face_2layer_m2",
  signFooter: "sign_footer",
  signDelivery: "sign_delivery",
} as const;

export type PriceKey = (typeof PRICE_KEYS)[keyof typeof PRICE_KEYS];
export type PriceTable = Partial<Record<PriceKey, number>>;

export type SignboardOptions = {
  material: "BAT" | "TOLE";
  faces: 1 | 2;
  /** Only two-faced tole boards can have 2 layers. */
  toleLayers: 1 | 2;
  hasFooter: boolean;
  hasDelivery: boolean;
};

type Common = {
  quantity: number;
  extraCost?: number;
  discount?: number;
};

export type PricingInput =
  | (Common & { type: "DECAL" | "BANNER"; widthCm: number; heightCm: number })
  | (Common & {
      type: "SIGNBOARD";
      widthCm: number;
      heightCm: number;
      options: SignboardOptions;
    })
  | (Common & { type: "OTHER"; unitPrice: number });

export type PricingResult = {
  priceKey: PriceKey | null;
  unitPrice: number;
  /** Area of one piece in m², null for OTHER. */
  areaM2: number | null;
  /** unitPrice × area × quantity (or unitPrice × quantity for OTHER). */
  base: number;
  footer: number;
  delivery: number;
  extraCost: number;
  /** base + footer + delivery + extraCost */
  subtotal: number;
  discount: number;
  /** subtotal − discount */
  total: number;
};

export class PricingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PricingError";
  }
}

export function signboardPriceKey(o: SignboardOptions): PriceKey {
  if (o.material === "BAT") {
    return o.faces === 2 ? PRICE_KEYS.signBat2Face : PRICE_KEYS.signBat1Face;
  }
  if (o.faces === 1) {
    if (o.toleLayers !== 1) {
      throw new PricingError("Bảng tole 1 mặt chỉ có 1 lớp tole.");
    }
    return PRICE_KEYS.signTole1Face;
  }
  return o.toleLayers === 2
    ? PRICE_KEYS.signTole2Face2Layer
    : PRICE_KEYS.signTole2Face1Layer;
}

function priceOf(table: PriceTable, key: PriceKey): number {
  const price = table[key];
  if (price === undefined) {
    throw new PricingError(`Chưa có giá cho mục "${key}" trong bảng giá.`);
  }
  return price;
}

function assertNonNegativeInt(value: number, label: string) {
  if (!Number.isInteger(value) || value < 0) {
    throw new PricingError(`${label} phải là số nguyên không âm.`);
  }
}

export function calculateOrder(
  input: PricingInput,
  table: PriceTable,
): PricingResult {
  const extraCost = input.extraCost ?? 0;
  const discount = input.discount ?? 0;

  assertNonNegativeInt(extraCost, "Chi phí phát sinh");
  assertNonNegativeInt(discount, "Giảm giá");
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new PricingError("Số lượng phải là số nguyên từ 1 trở lên.");
  }

  let priceKey: PriceKey | null = null;
  let unitPrice: number;
  let areaM2: number | null = null;
  let base: number;
  let footer = 0;
  let delivery = 0;

  if (input.type === "OTHER") {
    assertNonNegativeInt(input.unitPrice, "Đơn giá");
    unitPrice = input.unitPrice;
    base = unitPrice * input.quantity;
  } else {
    if (
      !Number.isInteger(input.widthCm) ||
      !Number.isInteger(input.heightCm) ||
      input.widthCm <= 0 ||
      input.heightCm <= 0
    ) {
      throw new PricingError("Kích thước phải lớn hơn 0.");
    }

    if (input.type === "SIGNBOARD") {
      priceKey = signboardPriceKey(input.options);
      if (input.options.hasFooter) footer = priceOf(table, PRICE_KEYS.signFooter);
      if (input.options.hasDelivery) {
        delivery = priceOf(table, PRICE_KEYS.signDelivery);
      }
    } else {
      priceKey = input.type === "DECAL" ? PRICE_KEYS.decal : PRICE_KEYS.banner;
    }

    unitPrice = priceOf(table, priceKey);
    const areaCm2 = input.widthCm * input.heightCm;
    areaM2 = areaCm2 / 10_000;
    // Integer maths first, round once at the end to the nearest đồng.
    base = Math.round((areaCm2 * unitPrice * input.quantity) / 10_000);
  }

  const subtotal = base + footer + delivery + extraCost;
  if (discount > subtotal) {
    throw new PricingError("Giảm giá không được lớn hơn tạm tính.");
  }

  return {
    priceKey,
    unitPrice,
    areaM2,
    base,
    footer,
    delivery,
    extraCost,
    subtotal,
    discount,
    total: subtotal - discount,
  };
}

/** Amount still owed on an order. Cancelled orders owe nothing. */
export function orderBalance(order: {
  total: number;
  status: string;
  payments: { amount: number }[];
}): number {
  if (order.status === "CANCELLED") return 0;
  const paid = order.payments.reduce((sum, p) => sum + p.amount, 0);
  return order.total - paid;
}
