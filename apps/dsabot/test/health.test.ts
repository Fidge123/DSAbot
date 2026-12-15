import { existsSync, mkdtempSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { Health, isHealthy, MAX_AGE_MS } from "../src/health.ts";

const file = () => join(mkdtempSync(join(tmpdir(), "dsabot-health-")), "healthy");

afterEach(() => {
  vi.useRealTimers();
});

test("is healthy only while connected", () => {
  const health = new Health(file());
  expect(isHealthy(health.file)).toBe(false);
  health.setConnected(true);
  expect(isHealthy(health.file)).toBe(true);
  health.setConnected(false);
  expect(existsSync(health.file)).toBe(false);
  expect(isHealthy(health.file)).toBe(false);
});

test("goes stale when the heartbeat stops", () => {
  const health = new Health(file());
  health.setConnected(true);
  expect(isHealthy(health.file, Date.now() + MAX_AGE_MS + 1000)).toBe(false);
});

test("the heartbeat refreshes the file while connected", () => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  const health = new Health(file());
  health.setConnected(true);
  const old = new Date(Date.now() - MAX_AGE_MS - 1000);
  utimesSync(health.file, old, old);
  expect(isHealthy(health.file)).toBe(false);
  health.startHeartbeat(1000);
  health.startHeartbeat(1000);
  vi.advanceTimersByTime(1000);
  expect(isHealthy(health.file)).toBe(true);
  health.stop();
  expect(isHealthy(health.file)).toBe(false);
});
