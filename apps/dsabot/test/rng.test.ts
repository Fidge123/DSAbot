import { EmptyRangeError } from "@dsabot/rules";
import { describe, expect, test } from "vitest";
import { cryptoRng } from "../src/bot/rng.ts";

describe("cryptoRng", () => {
  test("stays within small ranges", () => {
    for (let i = 0; i < 1000; i++) {
      const value = cryptoRng.int(1, 6);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
    }
  });

  test.each([2 ** 48, 999999999999999, Number.MAX_SAFE_INTEGER])("rolls 1 to %d", (max) => {
    for (let i = 0; i < 1000; i++) {
      const value = cryptoRng.int(1, max);
      expect(Number.isSafeInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(max);
    }
  });

  test("reaches the top of wide ranges", () => {
    const values = Array.from({ length: 100 }, () => cryptoRng.int(1, Number.MAX_SAFE_INTEGER));
    expect(values.some((value) => value > 2 ** 52)).toBe(true);
  });

  test("rejects empty ranges", () => {
    expect(() => cryptoRng.int(2, 1)).toThrow(EmptyRangeError);
  });
});
