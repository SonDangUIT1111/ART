import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { RedirectSignal, session } from "../../../../test/helpers";
import { create, form, resetDb, signboard } from "../../../../test/fixtures";
import { db } from "@/lib/db";
import { PRICE_KEYS } from "@/lib/pricing";
import { findCustomerByPhone } from "@/server/orders";
import { recordPaymentAction, setOrderStatusAction, updateOrderAction } from "./actions";

beforeEach(resetDb);

afterAll(() => db.$disconnect());

/** The signboard fixture as the edit form sends it: no deposit field. */
const editFields: Record<string, string> = { ...signboard };
delete editFields.deposit;

async function edit(id: string, fields: Record<string, string>, type = "SIGNBOARD") {
  try {
    return { state: await updateOrderAction(id, type, null, form(fields)), redirect: null };
  } catch (e) {
    if (e instanceof RedirectSignal) return { state: null, redirect: e.url };
    throw e;
  }
}

const setPrice = (key: string, price: number) =>
  db.priceItem.update({ where: { key }, data: { price } });

const load = (id: string) =>
  db.order.findUniqueOrThrow({ where: { id }, include: { customer: true, payments: true } });

describe("updateOrderAction", () => {
  it("stores footer and delivery on create", async () => {
    const { id } = await create(signboard);
    expect(await load(id!)).toMatchObject({ footer: 150_000, delivery: 100_000, total: 2_430_000 });
  });

  it("re-prices a new size with the prices the order was created at", async () => {
    const { id } = await create(signboard);
    await setPrice(PRICE_KEYS.signTole2Face1Layer, 600_000);
    await setPrice(PRICE_KEYS.signFooter, 200_000);

    const { redirect } = await edit(id!, { ...editFields, width: "4" });
    expect(redirect).toBe(`/orders/${id}`);

    // 4 × 0,8 m × 550.000 + 150.000 + 100.000 + 860.000
    expect(await load(id!)).toMatchObject({
      widthCm: 400,
      unitPrice: 550_000,
      footer: 150_000,
      delivery: 100_000,
      total: 2_870_000,
      code: "BH-0001",
    });
  });

  it("uses today's price only for what the order did not have", async () => {
    const noFooter: Record<string, string> = { ...signboard };
    delete noFooter.hasFooter;
    const { id } = await create(noFooter);
    await setPrice(PRICE_KEYS.signFooter, 200_000);

    await edit(id!, { ...editFields, material: "BAT" });
    // 3 × 0,8 m × 250.000 (bạt 2 mặt) + 200.000 + 100.000 + 860.000
    expect(await load(id!)).toMatchObject({
      priceKey: PRICE_KEYS.signBat2Face,
      unitPrice: 250_000,
      footer: 200_000,
      total: 1_760_000,
    });
  });

  it("refuses a total below what the customer paid and changes nothing", async () => {
    const { id } = await create(signboard);
    const { state } = await edit(id!, { ...editFields, width: "1", extraCost: "0" });
    expect(state?.error).toMatch(/nhỏ hơn số khách đã trả \(1\.000\.000đ\)/);
    expect(await load(id!)).toMatchObject({ widthCm: 300, total: 2_430_000 });
  });

  it("keeps payments and recomputes the debt", async () => {
    const { id } = await create(signboard);
    await recordPaymentAction(id!, null, form({ amount: "430.000", method: "CASH" }));
    await edit(id!, { ...editFields, discount: "30.000" });

    const order = await load(id!);
    expect(order.payments).toHaveLength(2);
    expect(order.total).toBe(2_400_000);
    expect((await findCustomerByPhone("0903456789"))?.debt).toBe(970_000);
  });

  it("moves the order to another customer when the phone changes", async () => {
    const { id } = await create(signboard);
    await edit(id!, { ...editFields, phone: "0911 222 333", name: "Chị Hạnh" });

    expect((await load(id!)).customer).toMatchObject({ phone: "0911222333", name: "Chị Hạnh" });
    expect((await findCustomerByPhone("0903456789"))?.debt).toBe(0);
    expect((await findCustomerByPhone("0911222333"))?.debt).toBe(1_430_000);
  });

  it("clears note and due date, and never changes the type", async () => {
    const { id } = await create({ ...signboard, note: "Nền đỏ", dueDate: "2026-12-20" });
    expect((await load(id!)).dueDate?.toISOString()).toBe("2026-12-20T00:00:00.000Z");

    await edit(id!, { ...editFields, type: "DECAL" });
    expect(await load(id!)).toMatchObject({ type: "SIGNBOARD", code: "BH-0001", note: null, dueDate: null });

    const { state } = await edit(id!, editFields, "DECAL");
    expect(state?.error).toBe("Không đổi được loại đơn.");
  });

  it("refuses to edit a cancelled order", async () => {
    const { id } = await create(signboard);
    await setOrderStatusAction(id!, null, form({ to: "CANCELLED" }));
    const { state } = await edit(id!, { ...editFields, width: "4" });
    expect(state?.error).toBe("Đơn đã huỷ. Mở lại đơn trước khi sửa.");
    expect((await load(id!)).widthCm).toBe(300);
  });

  it("returns field errors and saves nothing", async () => {
    const { id } = await create(signboard);
    const { state } = await edit(id!, { ...editFields, width: "", phone: "12" });
    expect(state?.fieldErrors).toMatchObject({ width: "Nhập kích thước", phone: "Số điện thoại không hợp lệ" });
    expect((await load(id!)).widthCm).toBe(300);
  });

  it("redirects to login and saves nothing when signed out", async () => {
    const { id } = await create(signboard);
    session.user = null;
    const { redirect } = await edit(id!, { ...editFields, width: "4" });
    expect(redirect).toBe("/login");
    session.user = { id: "test-user", name: "Test" };
    expect((await load(id!)).widthCm).toBe(300);
  });
});
