import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/main.ts", "src/healthcheck.ts"],
  format: "esm",
  platform: "node",
  target: "node26",
  outDir: "dist",
  sourcemap: true,
  noExternal: () => true,
  dts: false,
  outExtensions: () => ({ js: ".js" }),
});
