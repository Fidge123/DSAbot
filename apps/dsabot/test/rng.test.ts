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

  test("reaches both ends of a d1000", () => {
    const values = Array.from({ length: 20_000 }, () => cryptoRng.int(1, 1000));
    expect(Math.min(...values)).toBe(1);
    expect(Math.max(...values)).toBe(1000);
  });

  test("rejects empty ranges", () => {
    expect(() => cryptoRng.int(2, 1)).toThrow(EmptyRangeError);
  });
});
