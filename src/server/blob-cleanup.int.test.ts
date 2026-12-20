import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetDb } from "../../test/fixtures";
import { db } from "@/lib/db";

type Blob = { url: string; pathname: string; uploadedAt: Date };
const store = vi.hoisted(() => ({ blobs: [] as Blob[] }));
const del = vi.hoisted(() => vi.fn<(urls: string[]) => Promise<void>>(async () => {}));
const list = vi.hoisted(() =>
  vi.fn(async ({ cursor }: { cursor?: string }) => {
    // Two pages, to prove the loop follows the cursor.
    const half = Math.ceil(store.blobs.length / 2);
    return cursor
      ? { blobs: store.blobs.slice(half), hasMore: false }
      : { blobs: store.blobs.slice(0, half), hasMore: half < store.blobs.length, cursor: "next" };
  }),
);
vi.mock("@vercel/blob", () => ({ del, list }));

const { cleanupOrphanImages, ORPHAN_MAX_DELETE } = await import("./blob-cleanup");

const NOW = new Date("2026-12-20T20:00:00Z");
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);
const blob = (name: string, at: Date): Blob => ({
  url: `https://abc123.public.blob.vercel-storage.com/orders/${name}.jpg`,
  pathname: `orders/${name}.jpg`,
  uploadedAt: at,
});

async function orderWithImage(url: string) {
  const customer = await db.customer.create({ data: { name: "Khách thử", phone: `09${Math.random().toString().slice(2, 10)}` } });
  return db.order.create({
    data: {
      code: `KH-${Math.random().toString().slice(2, 6)}`,
      type: "OTHER",
      customerId: customer.id,
      quantity: 1,
      unitPrice: 0,
      subtotal: 0,
      total: 0,
      images: { create: [{ kind: "PREVIEW", url }] },
    },
  });
}

describe("cleanupOrphanImages", () => {
  beforeEach(async () => {
    await resetDb();
    del.mockClear();
    list.mockClear();
    store.blobs = [];
  });

  it("deletes only old files that no order uses", async () => {
    const used = blob("used", daysAgo(5));
    const orphan = blob("orphan", daysAgo(2));
    const fresh = blob("fresh", new Date(NOW.getTime() - 3_600_000));
    await orderWithImage(used.url);
    store.blobs = [used, orphan, fresh];

    const r = await cleanupOrphanImages({ now: NOW });

    expect(r).toMatchObject({ scanned: 3, inUse: 1, tooNew: 1, deleted: 1 });
    expect(del).toHaveBeenCalledWith([orphan.url]);
  });

  it("follows every page of the listing", async () => {
    await orderWithImage(blob("keep", daysAgo(9)).url);
    store.blobs = ["a", "b", "c", "d", "e"].map((n) => blob(n, daysAgo(3)));
    const r = await cleanupOrphanImages({ now: NOW });
    expect(r.scanned).toBe(5);
    expect(del.mock.calls[0][0]).toHaveLength(5);
  });

  it("dry run reports without deleting", async () => {
    await orderWithImage(blob("keep", daysAgo(9)).url);
    store.blobs = [blob("orphan", daysAgo(3))];
    const r = await cleanupOrphanImages({ now: NOW, dryRun: true });
    expect(r.orphans).toHaveLength(1);
    expect(r.deleted).toBe(0);
    expect(del).not.toHaveBeenCalled();
  });

  it("does nothing when the database has no orders", async () => {
    store.blobs = [blob("x", daysAgo(30))];
    const r = await cleanupOrphanImages({ now: NOW });
    expect(r.skipped).toBeTruthy();
    expect(list).not.toHaveBeenCalled();
    expect(del).not.toHaveBeenCalled();
  });

  it("deletes at most the per-run limit", async () => {
    await orderWithImage(blob("keep", daysAgo(9)).url);
    store.blobs = Array.from({ length: ORPHAN_MAX_DELETE + 5 }, (_, i) => blob(`o${i}`, daysAgo(3)));
    const r = await cleanupOrphanImages({ now: NOW });
    expect(r.orphans).toHaveLength(ORPHAN_MAX_DELETE + 5);
    expect(r.deleted).toBe(ORPHAN_MAX_DELETE);
  });
});
