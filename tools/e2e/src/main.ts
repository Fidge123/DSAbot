// Drives the bot under test in a Discord channel: see .github/workflows/e2e.yml.
import { CASES } from "./cases.ts";
import { Rest, sleep } from "./rest.ts";
import { Mismatch, Runner } from "./run.ts";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set`);
    process.exit(2);
  }
  return value;
}

const rest = new Rest(required("E2E_DRIVER_TOKEN"));
const runner = new Runner(rest, { channelId: required("E2E_CHANNEL_ID"), sleep });
try {
  await runner.run(CASES);
  console.log("All cases passed.");
} catch (error) {
  console.error(error instanceof Mismatch ? `✗ ${error.message}` : error);
  process.exit(1);
}
