// Exits 0 if the bot is connected to Discord, 1 otherwise; the image's HEALTHCHECK runs it.
import { isHealthy } from "./health.ts";

process.exit(isHealthy() ? 0 : 1);
