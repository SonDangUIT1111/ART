import "server-only";
import { del } from "@vercel/blob";
import { isOrderImageUrl } from "@/lib/blob";

/**
 * Deletes images that no order uses any more. Best effort: a failed delete
 * leaves unused files in the store, which must not fail the edit.
 */
export async function deleteOrderImages(urls: string[]) {
  const ours = urls.filter(isOrderImageUrl);
  if (ours.length === 0 || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    await del(ours);
  } catch (error) {
    console.error("[blob] could not delete removed images:", error);
  }
}
