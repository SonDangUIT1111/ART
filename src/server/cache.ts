import "server-only";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Every cached read of shop data carries this one tag, and every write
 * invalidates it (updateTag in the server actions). With two users and few
 * writes, one tag is simpler and safer than tracking which page shows what:
 * a payment changes orders, customers, the dashboard and the stats at once.
 */
export const SHOP_TAG = "shop";

/**
 * Call first inside each `"use cache: remote"` read. Remote, so the entries are
 * shared by every server instance (on Vercel: its Runtime Cache) instead of
 * living in one short-lived instance's memory.
 */
export function shopCache() {
  cacheTag(SHOP_TAG);
  cacheLife({
    // A browser may reuse a page it already has for 30 seconds. Your own
    // changes clear that at once; the other person's show within 30 seconds.
    stale: 30,
    // Safety net only: writes invalidate the tag, so the data is never older
    // than the last change. Refresh in the background once a day anyway.
    revalidate: 60 * 60 * 24,
    expire: 60 * 60 * 24 * 7,
  });
}
