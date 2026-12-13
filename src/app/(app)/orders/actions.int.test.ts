import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { RedirectSignal, session } from "../../../../test/helpers";
import { db } from "@/lib/db";
import { PRICE_KEYS } from "@/lib/pricing";
import { listOrders, findCustomerByPhone } from "@/server/orders";
import { createOrderAction, setOrderStatusAction } from "./actions";
import { savePricesAction } from "../prices/actions";

// Test fixture prices, not the shop's real prices.
const PRICES: Record<string, number> = {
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

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

const signboard = {
  type: "SIGNBOARD",
  phone: "0903 456 789",
  name: "Anh Tuấn",
  width: "3",
  height: "0,8",
  quantity: "1",
  material: "TOLE",
  faces: "2",
  toleLayers: "1",
  hasFooter: "on",
  hasDelivery: "on",
  extraCost: "860.000",
  deposit: "1.000.000",
};

/** Runs the create action and returns the new order id from the redirect. */
async function create(fields: Record<string, string>) {
  try {
    const state = await createOrderAction(null, form(fields));
    return { state, id: null };
  } catch (e) {
    if (e instanceof RedirectSignal) return { state: null, id: e.url.replace("/orders/", "") };
    throw e;
  }
}

beforeEach(async () => {
  session.user = { id: "test-user", name: "Test" };
  await db.$executeRawUnsafe(
    'TRUNCATE "Payment", "Order", "Customer", "OrderCounter", "PriceItem", "Expense" CASCADE',
  );
  await db.priceItem.createMany({
    data: Object.entries(PRICES).map(([key, price], i) => ({
      key,
      price,
      label: key,
      unit: "m²",
      sortOrder: i,
    })),
  });
});

afterAll(() => db.$disconnect());

describe("createOrderAction", () => {
  it("creates a signboard order priced on the server, with deposit and customer", async () => {
    const { id, state } = await create(signboard);
    expect(state).toBeNull();

    const order = await db.order.findUniqueOrThrow({
      where: { id: id! },
      include: { customer: true, payments: true },
    });
    expect(order.code).toBe("BH-0001");
    expect(order.widthCm).toBe(300);
    expect(order.heightCm).toBe(80);
    expect(order.unitPrice).toBe(550_000);
    expect(order.total).toBe(2_430_000);
    expect(order.customer.phone).toBe("0903456789");
    expect(order.payments).toMatchObject([{ kind: "DEPOSIT", amount: 1_000_000 }]);
  });

  it("ignores a client-sent total: price always comes from the price table", async () => {
    const { id } = await create({ ...signboard, total: "1", unitPrice: "1" });
    const order = await db.order.findUniqueOrThrow({ where: { id: id! } });
    expect(order.total).toBe(2_430_000);
  });

  it("returns field errors in Vietnamese and saves nothing", async () => {
    const { state } = await create({ type: "DECAL", phone: "12", name: "", quantity: "1" });
    expect(state?.fieldErrors).toMatchObject({
      phone: "Số điện thoại không hợp lệ",
      name: "Nhập tên khách",
      width: "Nhập kích thước",
      height: "Nhập kích thước",
    });
    expect(await db.order.count()).toBe(0);
    expect(await db.customer.count()).toBe(0);
  });

  it("rejects a deposit above the total without using up an order code", async () => {
    const { state } = await create({ ...signboard, deposit: "99.000.000" });
    expect(state?.fieldErrors?.deposit).toMatch(/Tiền cọc/);
    expect(await db.order.count()).toBe(0);

    const { id } = await create(signboard);
    const order = await db.order.findUniqueOrThrow({ where: { id: id! } });
    expect(order.code).toBe("BH-0001");
  });

  it("rejects one-faced tole with 2 layers", async () => {
    const { state } = await create({ ...signboard, faces: "1", toleLayers: "2" });
    expect(state?.error).toMatch(/1 mặt chỉ có 1 lớp/);
  });

  it("creates OTHER orders from unit price × quantity", async () => {
    const { id } = await create({
      type: "OTHER",
      phone: "0911222333",
      name: "Chị Hạnh",
      unitPrice: "1.500",
      quantity: "500",
    });
    const order = await db.order.findUniqueOrThrow({ where: { id: id! } });
    expect(order).toMatchObject({ code: "KH-0001", total: 750_000, widthCm: null, priceKey: null });
  });

  it("reuses the customer by phone and keeps per-type codes", async () => {
    await create(signboard);
    const { id } = await create({ ...signboard, type: "DECAL", phone: "0903.456.789", name: "Anh Tuấn Phát" });
    const order = await db.order.findUniqueOrThrow({ where: { id: id! }, include: { customer: true } });
    expect(order.code).toBe("DC-0001");
    expect(await db.customer.count()).toBe(1);
    expect(order.customer.name).toBe("Anh Tuấn Phát");
  });

  it("redirects to login and saves nothing when signed out", async () => {
    session.user = null;
    const { id } = await create(signboard);
    expect(id).toBe("/login");
    expect(await db.order.count()).toBe(0);
  });
});

describe("setOrderStatusAction", () => {
  it("moves step by step and rejects skipping", async () => {
    const { id } = await create(signboard);
    const set = (to: string) => setOrderStatusAction(id!, null, form({ to }));

    expect(await set("DELIVERED")).toEqual({ error: "Không thể chuyển sang trạng thái này." });
    expect(await set("DONE")).toBeNull();
    expect(await set("DELIVERED")).toBeNull();
    expect(await set("CANCELLED")).toEqual({ error: "Không thể chuyển sang trạng thái này." });
    expect((await db.order.findUniqueOrThrow({ where: { id: id! } })).status).toBe("DELIVERED");
  });

  it("rejects unknown statuses", async () => {
    const { id } = await create(signboard);
    expect(await setOrderStatusAction(id!, null, form({ to: "PAID" }))).toEqual({
      error: "Trạng thái không hợp lệ.",
    });
  });

  it("cancelled orders no longer count as debt", async () => {
    const { id } = await create(signboard);
    expect((await findCustomerByPhone("0903456789"))?.debt).toBe(1_430_000);

    await setOrderStatusAction(id!, null, form({ to: "CANCELLED" }));
    expect((await findCustomerByPhone("0903456789"))?.debt).toBe(0);
  });
});

describe("listOrders", () => {
  it("filters by type and status and searches name, phone and code", async () => {
    await create(signboard);
    await create({ type: "OTHER", phone: "0911222333", name: "Chị Hạnh", unitPrice: "1000", quantity: "2" });

    expect(await listOrders({ type: "OTHER" })).toHaveLength(1);
    expect(await listOrders({ status: "DONE" })).toHaveLength(0);
    expect((await listOrders({ q: "hạnh" }))[0].customer.name).toBe("Chị Hạnh");
    expect((await listOrders({ q: "456 789" }))[0].code).toBe("BH-0001");
    expect((await listOrders({ q: "kh-0001" }))[0].code).toBe("KH-0001");

    const [bh] = await listOrders({ type: "SIGNBOARD" });
    expect(bh.balance).toBe(1_430_000);
  });
});

describe("savePricesAction", () => {
  it("updates prices without touching existing orders", async () => {
    const { id } = await create(signboard);

    const fd = new FormData();
    fd.set(`price:${PRICE_KEYS.signTole2Face1Layer}`, "600.000");
    expect(await savePricesAction(null, fd)).toEqual({ ok: true });

    const item = await db.priceItem.findUniqueOrThrow({ where: { key: PRICE_KEYS.signTole2Face1Layer } });
    expect(item.price).toBe(600_000);
    const order = await db.order.findUniqueOrThrow({ where: { id: id! } });
    expect(order.unitPrice).toBe(550_000);
    expect(order.total).toBe(2_430_000);
  });

  it("rejects invalid prices", async () => {
    const fd = new FormData();
    fd.set(`price:${PRICE_KEYS.decal}`, "-5");
    expect((await savePricesAction(null, fd))?.error).toMatch(/không hợp lệ/);
  });
});
