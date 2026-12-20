import { timingSafeEqual } from "node:crypto";
import { cleanupOrphanImages } from "@/server/blob-cleanup";

// Called once a day by Vercel Cron (see vercel.json), which sends
// "Authorization: Bearer $CRON_SECRET". Without that secret configured the
// route refuses every request.
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return Response.json({ error: "BLOB_READ_WRITE_TOKEN is not set" }, { status: 500 });
  }
  // One Blob store serves both production and local development, but each
  // has its own database. Seen from the dev database, every production image
  // looks unused, so only the production deployment may delete anything.
  const dryRun =
    process.env.VERCEL_ENV !== "production" ||
    new URL(request.url).searchParams.get("dryRun") === "1";
  try {
    const r = await cleanupOrphanImages({ dryRun });
    console.log(
      `[blob-cleanup] scanned=${r.scanned} inUse=${r.inUse} tooNew=${r.tooNew} orphans=${r.orphans.length} deleted=${r.deleted}${dryRun ? " (dry run)" : ""}${r.skipped ? ` skipped: ${r.skipped}` : ""}`,
    );
    return Response.json({ ...r, orphans: r.orphans.length });
  } catch (error) {
    console.error("[blob-cleanup] failed:", error);
    return Response.json({ error: "cleanup failed" }, { status: 500 });
  }
}
