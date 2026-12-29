import { mkdtempSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { Health, INTERVAL_MS, isHealthy, MAX_AGE_MS } from "../src/health.ts";

const newFile = () => join(mkdtempSync(join(tmpdir(), "dsabot-health-")), "healthy");

afterEach(() => {
  vi.useRealTimers();
});

test("is healthy only while connected", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const file = newFile();
  const health = new Health(file);
  expect(isHealthy(file)).toBe(false);
  health.setConnected(true);
  expect(isHealthy(file)).toBe(true);
  health.setConnected(false);
  vi.advanceTimersByTime(INTERVAL_MS);
  expect(isHealthy(file)).toBe(false);
});

test("the heartbeat refreshes the file, which goes stale without it", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const file = newFile();
  new Health(file).setConnected(true);
  const old = new Date(Date.now() - MAX_AGE_MS - 1000);
  utimesSync(file, old, old);
  expect(isHealthy(file)).toBe(false);
  vi.advanceTimersByTime(INTERVAL_MS);
  expect(isHealthy(file)).toBe(true);
});
