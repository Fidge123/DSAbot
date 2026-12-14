import { isHealthy } from "./health.ts";

process.exit(isHealthy() ? 0 : 1);
