import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { main: "src/main.ts", healthcheck: "src/healthcheck.ts", regelwiki: "../../tools/regelwiki/src/main.ts" },
  format: "esm",
  platform: "node",
  target: "node26",
  outDir: "dist",
  sourcemap: true,
  noExternal: () => true,
  dts: false,
  outExtensions: () => ({ js: ".js" }),
});
