import "server-only";
import { del, list } from "@vercel/blob";
import { db } from "@/lib/db";
import { ORDER_IMAGE_PREFIX } from "@/lib/blob";

/**
 * Files younger than this are never touched: a save may still be on its way
 * (images upload first, the order is written after), or the user may press
 * save again after an error.
 */
export const ORPHAN_GRACE_MS = 24 * 60 * 60 * 1000;

/** Upper bound per run, so a mistake can never empty the store in one go. */
export const ORPHAN_MAX_DELETE = 200;

export type CleanupResult = {
  scanned: number;
  inUse: number;
  tooNew: number;
  orphans: string[];
  deleted: number;
  dryRun: boolean;
  skipped?: string;
};

/**
 * Deletes order images in Blob that no order points to any more: files whose
 * save failed and was abandoned. Runs without a user session (from the
 * nightly cron), so it must not be reachable from any page or action.
 */
export async function cleanupOrphanImages({
  now = new Date(),
  dryRun = false,
}: { now?: Date; dryRun?: boolean } = {}): Promise<CleanupResult> {
  const result: CleanupResult = { scanned: 0, inUse: 0, tooNew: 0, orphans: [], deleted: 0, dryRun };

  // Read the database first: a file uploaded after this point is newer than
  // the grace period anyway, so it cannot be mistaken for an orphan.
  const [rows, orderCount] = await Promise.all([
    db.orderImage.findMany({ select: { url: true } }),
    db.order.count(),
  ]);
  const used = new Set(rows.map((r) => new URL(r.url).pathname.slice(1)));

  // An empty database next to a store full of files more likely means the
  // wrong database than a shop that never saved an order. Do nothing.
  if (orderCount === 0) {
    result.skipped = "no orders in the database";
    return result;
  }

  let cursor: string | undefined;
  do {
    const page = await list({ prefix: ORDER_IMAGE_PREFIX, cursor, limit: 1000 });
    for (const blob of page.blobs) {
      result.scanned++;
      if (used.has(blob.pathname)) result.inUse++;
      else if (now.getTime() - new Date(blob.uploadedAt).getTime() < ORPHAN_GRACE_MS) result.tooNew++;
      else result.orphans.push(blob.url);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);

  const batch = result.orphans.slice(0, ORPHAN_MAX_DELETE);
  if (!dryRun && batch.length > 0) {
    await del(batch);
    result.deleted = batch.length;
  }
  return result;
}
