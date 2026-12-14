import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{packages,apps,tools}/*/test/**/*.test.ts"],
    // The database tests start a PostgreSQL container once per file.
    testTimeout: 30_000,
    hookTimeout: 120_000,
    coverage: {
      provider: "v8",
      include: ["{packages,apps,tools}/*/src/**"],
      // Entry points that only wire things up; the e2e workflow runs them against Discord.
      exclude: ["{apps,tools}/*/src/main.ts", "apps/dsabot/src/healthcheck.ts"],
      thresholds: { lines: 80, "packages/rules/src/**": { lines: 90 } },
    },
  },
});
