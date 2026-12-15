import { closeSync, openSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const HEALTH_FILE = process.env.HEALTH_FILE || join(tmpdir(), "dsabot-healthy");
export const INTERVAL_MS = 30_000;
export const MAX_AGE_MS = 3 * INTERVAL_MS;

function touch(file: string): void {
  const now = new Date();
  try {
    utimesSync(file, now, now);
  } catch {
    closeSync(openSync(file, "a"));
  }
}

export class Health {
  readonly file: string;
  private connected = false;
  private timer: NodeJS.Timeout | undefined;

  constructor(file = HEALTH_FILE) {
    this.file = file;
  }

  setConnected(connected: boolean): void {
    this.connected = connected;
    if (connected) touch(this.file);
    else rmSync(this.file, { force: true });
  }

  startHeartbeat(interval = INTERVAL_MS): void {
    this.timer ??= setInterval(() => {
      if (this.connected) touch(this.file);
    }, interval);
  }

  stop(): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.setConnected(false);
  }
}

export function isHealthy(file = HEALTH_FILE, now = Date.now()): boolean {
  try {
    return now - statSync(file).mtimeMs < MAX_AGE_MS;
  } catch {
    return false;
  }
}
