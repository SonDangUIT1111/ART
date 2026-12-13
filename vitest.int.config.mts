import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Integration tests: real Postgres (TEST_DATABASE_URL), mocked session. */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "server-only": fileURLToPath(new URL("./test/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.int.test.ts"],
    setupFiles: ["./test/int-setup.ts"],
    fileParallelism: false,
  },
});
