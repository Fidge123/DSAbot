import { expect, test } from "vitest";
import { cryptoRng } from "../src/bot/rng.ts";

test("cryptoRng reaches both ends of a d1000, but nothing outside", () => {
  const values = Array.from({ length: 20_000 }, () => cryptoRng.int(1, 1000));
  expect(Math.min(...values)).toBe(1);
  expect(Math.max(...values)).toBe(1000);
});
