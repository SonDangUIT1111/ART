import { describe, expect, it } from "vitest";
import { isOrderImageUrl } from "./blob";

describe("isOrderImageUrl", () => {
  it("accepts a public Blob URL under orders/", () => {
    expect(isOrderImageUrl("https://abc123.public.blob.vercel-storage.com/orders/mau-x1.jpg")).toBe(true);
  });

  it.each([
    "not a url",
    "http://abc123.public.blob.vercel-storage.com/orders/a.jpg",
    "https://abc123.public.blob.vercel-storage.com/avatars/a.jpg",
    "https://public.blob.vercel-storage.com.evil.com/orders/a.jpg",
    "https://evil.com/orders/a.jpg?x=.public.blob.vercel-storage.com",
    "https://user:pw@abc123.public.blob.vercel-storage.com/orders/a.jpg",
  ])("rejects %s", (url) => {
    expect(isOrderImageUrl(url)).toBe(false);
  });
});
