import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{packages,apps,tools}/*/test/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 120_000,
    coverage: {
      provider: "v8",
      include: ["{packages,apps,tools}/*/src/**"],
      exclude: [
        "{apps,tools}/*/src/main.ts",
        "apps/dsabot/src/healthcheck.ts",
        "apps/web/src/{routes,lib/server,hooks.server.ts,**/*.svelte,app.html}",
      ],
      thresholds: { lines: 80, "packages/rules/src/**": { lines: 90 } },
    },
  },
});
