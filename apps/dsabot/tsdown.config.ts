import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { main: "src/main.ts", healthcheck: "src/healthcheck.ts", regelwiki: "../../tools/regelwiki/src/main.ts" },
  sourcemap: true,
  deps: { alwaysBundle: () => true },
  fixedExtension: false,
});
