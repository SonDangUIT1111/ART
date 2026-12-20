import { z } from "zod";

/** Uploaded logos live in the same public Blob store, under their own folder. */
export const BRAND_PREFIX = "branding/";

export const DEFAULT_BRAND = { name: "ThaiSonArt", tagline: "Tiệm bảng hiệu" };

/** The default icon files in public/, used while no logo is uploaded. */
export const DEFAULT_ICONS = {
  icon512: "/icon-512.png",
  icon192: "/icon-192.png",
  maskable512: "/icon-maskable-512.png",
  apple180: "/apple-icon.png",
  favicon: "/icon.svg",
};

const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

/** True for an https URL of a public Vercel Blob under branding/. */
export function isBrandUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.hostname.endsWith(BLOB_HOST_SUFFIX) &&
    url.pathname.startsWith(`/${BRAND_PREFIX}`) &&
    url.username === "" &&
    url.password === ""
  );
}

const brandUrl = z.string().refine(isBrandUrl, "Logo không hợp lệ, chọn lại ảnh");

/** One uploaded logo, made in the browser in each size the app needs. */
export const logoSetSchema = z.object({
  icon512: brandUrl,
  icon192: brandUrl,
  maskable512: brandUrl,
  apple180: brandUrl,
  favicon: brandUrl,
});
export type LogoSet = z.infer<typeof logoSetSchema>;

export type Brand = { name: string; tagline: string; logo: LogoSet | null };

export const brandFormSchema = z.object({
  name: z.string().trim().min(1, "Nhập tên tiệm").max(40, "Tên tiệm tối đa 40 ký tự"),
  tagline: z.string().trim().max(60, "Dòng mô tả tối đa 60 ký tự"),
});

/**
 * Two letters for the default mark: the first letters of the first two words,
 * or the capitals of a single CamelCase word ("ThaiSonArt" → "TS").
 */
export function brandInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length >= 2) return (words[0][0] + words[1][0]).toLocaleUpperCase("vi");
  const caps = words[0].match(/\p{Lu}/gu) ?? [];
  if (caps.length >= 2) return caps.slice(0, 2).join("");
  return words[0].slice(0, 2).toLocaleUpperCase("vi");
}

/** Icon URLs to use, falling back to the default files. */
export function brandIcons(brand: Brand) {
  return brand.logo ?? DEFAULT_ICONS;
}
