import { rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const HEALTH_FILE = process.env.HEALTH_FILE || join(tmpdir(), "dsabot-healthy");
export const INTERVAL_MS = 30_000;
export const MAX_AGE_MS = 3 * INTERVAL_MS;

/** Refreshes the file while connected. */
export class Health {
  private readonly file: string;
  private timer: NodeJS.Timeout | undefined;

  constructor(file = HEALTH_FILE) {
    this.file = file;
  }

  setConnected(connected: boolean): void {
    clearInterval(this.timer);
    if (connected) {
      writeFileSync(this.file, "");
      this.timer = setInterval(() => writeFileSync(this.file, ""), INTERVAL_MS);
    } else {
      rmSync(this.file, { force: true });
    }
  }
}

export function isHealthy(file = HEALTH_FILE, now = Date.now()): boolean {
  try {
    return now - statSync(file).mtimeMs < MAX_AGE_MS;
  } catch {
    return false;
  }
}
