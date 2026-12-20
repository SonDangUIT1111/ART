import { describe, expect, it } from "vitest";
import { brandInitials, isBrandUrl, logoSetSchema } from "./brand";

describe("brandInitials", () => {
  it.each([
    ["ThaiSonArt", "TS"],
    ["Thái Sơn", "TS"],
    ["quảng cáo đẹp", "QC"],
    ["bảng", "BẢ"],
    ["  ", "?"],
  ])("%s → %s", (name, out) => expect(brandInitials(name)).toBe(out));
});

describe("isBrandUrl", () => {
  const ok = "https://abc.public.blob.vercel-storage.com/branding/logo-512-x1.png";
  it("accepts a branding blob", () => expect(isBrandUrl(ok)).toBe(true));
  it.each([
    "https://abc.public.blob.vercel-storage.com/orders/a.jpg",
    "http://abc.public.blob.vercel-storage.com/branding/a.png",
    "https://evil.example.com/branding/a.png",
    "javascript:alert(1)",
  ])("rejects %s", (u) => expect(isBrandUrl(u)).toBe(false));
  it("a logo set needs every size", () => {
    expect(logoSetSchema.safeParse({ icon512: ok }).success).toBe(false);
  });
});
