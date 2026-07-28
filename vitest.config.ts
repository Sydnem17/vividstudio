import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  // tsconfig uses jsx: "preserve" for Next; tests need it actually compiled.
  esbuild: { jsx: "automatic" },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // The browser integration suite launches Chromium and publishes packages.
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
