import { afterEach, describe, expect, it, vi } from "vitest";

const cleanup = vi.hoisted(() =>
  vi.fn(async ({ dryRun }: { dryRun: boolean }) => ({
    scanned: 1, inUse: 0, tooNew: 0, orphans: ["x"], deleted: dryRun ? 0 : 1, dryRun,
  })),
);
vi.mock("@/server/blob-cleanup", () => ({ cleanupOrphanImages: cleanup }));
const { GET } = await import("./route");

const call = (auth?: string, query = "") =>
  GET(new Request(`http://x/api/cron/blob-cleanup${query}`, auth ? { headers: { authorization: auth } } : {}));

describe("GET /api/cron/blob-cleanup", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    cleanup.mockClear();
  });

  it("refuses every request when CRON_SECRET is not set", async () => {
    vi.stubEnv("CRON_SECRET", "");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "t");
    expect((await call("Bearer ")).status).toBe(401);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it("refuses a wrong or missing secret", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "t");
    expect((await call()).status).toBe(401);
    expect((await call("Bearer nope")).status).toBe(401);
    expect(cleanup).not.toHaveBeenCalled();
  });

  it("deletes only on the production deployment", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "t");
    vi.stubEnv("VERCEL_ENV", "preview");
    await call("Bearer s3cret");
    expect(cleanup).toHaveBeenLastCalledWith({ dryRun: true });

    vi.stubEnv("VERCEL_ENV", "production");
    const res = await call("Bearer s3cret");
    expect(res.status).toBe(200);
    expect(cleanup).toHaveBeenLastCalledWith({ dryRun: false });
    await call("Bearer s3cret", "?dryRun=1");
    expect(cleanup).toHaveBeenLastCalledWith({ dryRun: true });
  });
});
