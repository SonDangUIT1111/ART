import { beforeEach, describe, expect, it, vi } from "vitest";
import { form, resetDb } from "../../../../test/fixtures";
import { db } from "@/lib/db";
import { updateBrandAction } from "./actions";

const del = vi.hoisted(() => vi.fn<(urls: string[]) => Promise<void>>(async () => {}));
vi.mock("@vercel/blob", () => ({ del }));

const url = (k: string, v = "1") => `https://abc.public.blob.vercel-storage.com/branding/logo-${k}-${v}.png`;
const logo = (v: string) =>
  JSON.stringify(Object.fromEntries(["icon512", "icon192", "maskable512", "apple180", "favicon"].map((k) => [k, url(k, v)])));

const save = (fields: Record<string, string>) => updateBrandAction(null, form(fields));
const row = () => db.shopSettings.findUnique({ where: { id: 1 } });

describe("updateBrandAction", () => {
  beforeEach(async () => {
    await resetDb();
    del.mockClear();
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "test");
  });

  it("saves the name and tagline, keeping the logo", async () => {
    expect(await save({ name: "  Quảng Cáo Thái Sơn ", tagline: "Bảng hiệu", logo: "keep" })).toEqual({ ok: true });
    expect(await row()).toMatchObject({ name: "Quảng Cáo Thái Sơn", tagline: "Bảng hiệu", logo: null });
  });

  it("rejects an empty or too long name", async () => {
    expect((await save({ name: " ", tagline: "" }))?.fieldErrors?.name).toBeTruthy();
    expect((await save({ name: "x".repeat(41), tagline: "" }))?.fieldErrors?.name).toBeTruthy();
    expect(await row()).toBeNull();
  });

  it("rejects a logo outside branding/ or with a size missing", async () => {
    const foreign = logo("1").replaceAll("/branding/", "/orders/");
    expect((await save({ name: "A", tagline: "", logo: foreign }))?.error).toBeTruthy();
    expect((await save({ name: "A", tagline: "", logo: JSON.stringify({ icon512: url("icon512") }) }))?.error).toBeTruthy();
    expect(await row()).toBeNull();
  });

  it("replacing the logo deletes the old files, going back to default deletes the rest", async () => {
    await save({ name: "A", tagline: "", logo: logo("1") });
    expect(del).not.toHaveBeenCalled();

    await save({ name: "A", tagline: "", logo: logo("2") });
    expect(del.mock.calls[0][0].sort()).toEqual(Object.values(JSON.parse(logo("1"))).sort());

    await save({ name: "A", tagline: "", logo: "default" });
    expect(del.mock.calls[1][0].sort()).toEqual(Object.values(JSON.parse(logo("2"))).sort());
    expect((await row())?.logo).toBeNull();
  });
});
