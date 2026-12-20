/**
 * Sample images live in a public Vercel Blob store under orders/. A public
 * blob URL has an unguessable random suffix, so only people who see it inside
 * the app (or are sent it) can open it.
 */
export const ORDER_IMAGE_PREFIX = "orders/";
export const ORDER_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const ORDER_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
/** Most images of one kind (note or preview) an order can hold. */
export const ORDER_IMAGES_MAX = 10;

const BLOB_HOST_SUFFIX = ".public.blob.vercel-storage.com";

/** True for an https URL of a public Vercel Blob under orders/. */
export function isOrderImageUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.hostname.endsWith(BLOB_HOST_SUFFIX) &&
    url.pathname.startsWith(`/${ORDER_IMAGE_PREFIX}`) &&
    url.username === "" &&
    url.password === ""
  );
}
