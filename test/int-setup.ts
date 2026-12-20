import { vi } from "vitest";

const url = process.env.TEST_DATABASE_URL;
if (!url) throw new Error("Set TEST_DATABASE_URL to run integration tests.");
// These tests TRUNCATE every table: refuse anything that is not a test database.
if (!/\/[^/?]*test[^/?]*(\?|$)/.test(url)) {
  throw new Error(`TEST_DATABASE_URL must point to a database whose name contains "test": ${url}`);
}
process.env.DATABASE_URL = url;

vi.mock("@/server/session", async () => {
  const { session, RedirectSignal } = await import("./helpers");
  return {
    verifySession: async () => {
      if (!session.user) throw new RedirectSignal("/login");
      return session.user;
    },
  };
});

vi.mock("next/navigation", async () => {
  const { RedirectSignal } = await import("./helpers");
  return {
    redirect: (to: string) => {
      throw new RedirectSignal(to);
    },
    notFound: () => {
      throw new Error("notFound");
    },
  };
});

vi.mock("next/cache", () => ({
  revalidatePath: () => {},
  refresh: () => {},
  updateTag: () => {},
  cacheTag: () => {},
  cacheLife: () => {},
  io: async () => {},
}));
