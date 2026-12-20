import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { RedirectSignal } from "../../../../test/helpers";
import { form, resetDb, signboard } from "../../../../test/fixtures";
import { db } from "@/lib/db";
import { createOrderAction, updateOrderAction } from "./actions";

const del = vi.hoisted(() => vi.fn<(urls: string[]) => Promise<void>>(async () => {}));
vi.mock("@vercel/blob", () => ({ del }));

const img = (name: string) => `https://abc123.public.blob.vercel-storage.com/orders/${name}.jpg`;
const [A, B, C, D] = ["a", "b", "c", "d"].map(img);

type Fields = Record<string, string | string[]>;

const editFields: Fields = { ...signboard };
delete editFields.deposit;

async function run(action: () => Promise<unknown>) {
  try {
    return { state: (await action()) as Awaited<ReturnType<typeof createOrderAction>>, url: null };
  } catch (e) {
    if (e instanceof RedirectSignal) return { state: null, url: e.url };
    throw e;
  }
}
const create = async (fields: Fields) => {
  const r = await run(() => createOrderAction(null, form(fields)));
  return { ...r, id: r.url?.replace("/orders/", "") ?? null };
};
const edit = (id: string, fields: Fields) =>
  run(() => updateOrderAction(id, "SIGNBOARD", null, form(fields)));

const imagesOf = async (id: string) => {
  const rows = await db.orderImage.findMany({ where: { orderId: id }, orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] });
  return {
    note: rows.filter((r) => r.kind === "NOTE").map((r) => r.url),
    preview: rows.filter((r) => r.kind === "PREVIEW").map((r) => r.url),
  };
};

const savedToken = process.env.BLOB_READ_WRITE_TOKEN;
beforeAll(() => {
  process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test_token";
});
afterAll(async () => {
  process.env.BLOB_READ_WRITE_TOKEN = savedToken;
  await db.$disconnect();
});
beforeEach(async () => {
  del.mockClear();
  await resetDb();
});

describe("order images", () => {
  it("saves several images of each kind, in order", async () => {
    const { id } = await create({ ...signboard, noteImages: [B, A], previewImages: [C, D] });
    expect(await imagesOf(id!)).toEqual({ note: [B, A], preview: [C, D] });
  });

  it("drops a repeated image", async () => {
    const { id } = await create({ ...signboard, previewImages: [A, A, B] });
    expect((await imagesOf(id!)).preview).toEqual([A, B]);
  });

  it("rejects an image that is not in the shop's Blob store", async () => {
    for (const bad of [
      "https://evil.example.com/orders/x.jpg",
      "http://abc123.public.blob.vercel-storage.com/orders/x.jpg",
      "https://abc123.public.blob.vercel-storage.com/other/x.jpg",
      "javascript:alert(1)",
    ]) {
      const { state, id } = await create({ ...signboard, noteImages: [A, bad] });
      expect(id).toBeNull();
      expect(state?.fieldErrors?.noteImages).toBeTruthy();
    }
    expect(await db.order.count()).toBe(0);
  });

  it("rejects more than 10 images of one kind", async () => {
    const many = Array.from({ length: 11 }, (_, i) => img(`p${i}`));
    const { state, id } = await create({ ...signboard, previewImages: many });
    expect(id).toBeNull();
    expect(state?.fieldErrors?.previewImages).toBeTruthy();
  });

  it("replaces the image lists on edit and deletes only removed files", async () => {
    const { id } = await create({ ...signboard, noteImages: [A, B], previewImages: [C] });
    const { url } = await edit(id!, { ...editFields, noteImages: [B], previewImages: [C, D] });
    expect(url).toBe(`/orders/${id}`);
    expect(await imagesOf(id!)).toEqual({ note: [B], preview: [C, D] });
    expect(del).toHaveBeenCalledExactlyOnceWith([A]);
  });

  it("keeps a file that moves from notes to previews", async () => {
    const { id } = await create({ ...signboard, noteImages: [A] });
    await edit(id!, { ...editFields, previewImages: [A] });
    expect(await imagesOf(id!)).toEqual({ note: [], preview: [A] });
    expect(del).not.toHaveBeenCalled();
  });

  it("removes every image and its files", async () => {
    const { id } = await create({ ...signboard, noteImages: [A], previewImages: [B] });
    await edit(id!, editFields);
    expect(await imagesOf(id!)).toEqual({ note: [], preview: [] });
    expect(del).toHaveBeenCalledExactlyOnceWith([A, B]);
  });

  it("keeps images and files when the edit is rejected", async () => {
    const { id } = await create({ ...signboard, noteImages: [A] });
    // 1.000.000đ already paid; a total below that is refused.
    const { state } = await edit(id!, { ...editFields, width: "0,1", extraCost: "0", noteImages: [B] });
    expect(state?.error).toBeTruthy();
    expect((await imagesOf(id!)).note).toEqual([A]);
    expect(del).not.toHaveBeenCalled();
  });

  it("still saves the edit when deleting old files fails", async () => {
    del.mockRejectedValueOnce(new Error("network"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    const { id } = await create({ ...signboard, noteImages: [A] });
    const { url } = await edit(id!, { ...editFields, noteImages: [B] });
    expect(url).toBe(`/orders/${id}`);
    expect((await imagesOf(id!)).note).toEqual([B]);
    quiet.mockRestore();
  });
});
