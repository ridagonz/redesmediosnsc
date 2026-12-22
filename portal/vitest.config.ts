import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname, "server-only": `${import.meta.dirname}/tests/vacio.ts` } },
  test: { testTimeout: 30_000, hookTimeout: 40_000, fileParallelism: false },
});
