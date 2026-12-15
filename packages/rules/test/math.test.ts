import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { ArithmeticError, calc, EmptyRangeError, isCalcError, ParseError, type Rng } from "../src/index.ts";
import { int, ljust, rjust, strip } from "../src/py.ts";

function fixed(...values: number[]): Rng {
  return { int: (min, max) => Math.min(Math.max(values.shift() ?? min, min), max) };
}

describe("calc", () => {
  test.each([
    ["1+2*3", 7],
    ["(1+2)*3", 9],
    ["10/4", 2.5],
    ["- -3", 3],
    ["2*-3", -6],
    ["3 + 4 garbage", 7],
    ["3+(1", 3],
    ["7 -", 7],
  ])("%s = %d", (text, value) => {
    expect(calc(text, fixed()).value).toBe(value);
  });

  test("rolls groups of dice in order", () => {
    expect(calc("2d6+d4", fixed(3, 5, 2))).toEqual({
      value: 10,
      rolls: [
        [6, [3, 5]],
        [4, [2]],
      ],
    });
  });

  test("chained dice roll every group but keep the last", () => {
    expect(calc("2d6d4", fixed(1, 2, 3, 4))).toEqual({
      value: 7,
      rolls: [
        [6, [1, 2]],
        [4, [3, 4]],
      ],
    });
  });

  test("a die can set the sides of another", () => {
    expect(calc("d(d6)", fixed(4, 2))).toEqual({
      value: 2,
      rolls: [
        [6, [4]],
        [4, [2]],
      ],
    });
  });

  test.each([
    ["", ParseError],
    ["(1+2", ParseError],
    ["abc", ParseError],
    ["4/0", ArithmeticError],
    ["3d0", EmptyRangeError],
    ["9".repeat(400), ArithmeticError],
    ["5000d6", ArithmeticError],
    ["1d9007199254740993", ArithmeticError],
  ])("%s fails with %o", (text, error) => {
    const rng: Rng = {
      int: (min, max) =>
        min > max
          ? (() => {
              throw new EmptyRangeError();
            })()
          : min,
    };
    expect(() => calc(text, rng)).toThrow(error);
  });

  test("zero dice roll nothing", () => {
    expect(calc("0d0", fixed())).toEqual({ value: 0, rolls: [[0, []]] });
  });

  test("NdM stays between N and N*M with N dice", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 100 }), fc.integer(), (n, m, seed) => {
        let state = seed;
        const rng: Rng = {
          int: (min, max) => {
            state = (state * 1103515245 + 12345) | 0;
            return min + (Math.abs(state) % (max - min + 1));
          },
        };
        const { value, rolls } = calc(`${n}d${m}`, rng);
        expect(value).toBeGreaterThanOrEqual(n);
        expect(value).toBeLessThanOrEqual(n * m);
        expect(rolls).toHaveLength(1);
        expect(rolls[0]?.[1]).toHaveLength(n);
      }),
    );
  });

  test("any input over the dice alphabet parses or fails with a calc error", () => {
    fc.assert(
      fc.property(fc.string({ unit: fc.constantFrom(..."0123456789+-*/()dwDW ") }), (text) => {
        try {
          calc(text, fixed());
        } catch (error) {
          expect(isCalcError(error)).toBe(true);
        }
      }),
    );
  });
});

describe("Python semantics", () => {
  test("strip uses Python's whitespace", () => {
    expect(strip("\x1c a \x85")).toBe("a");
    expect(strip("﻿a")).toBe("﻿a");
    expect(strip(", 1,2, ", ", ")).toBe("1,2");
  });

  test("padding counts code points", () => {
    expect(rjust("ä", 3)).toBe("  ä");
    expect(ljust("😀", 3)).toBe("😀  ");
    expect(rjust("toolong", 3)).toBe("toolong");
  });

  test("int truncates toward zero and rejects infinity", () => {
    expect(int(-2.5)).toBe(-2);
    expect(Object.is(int(-0.5), 0)).toBe(true);
    expect(() => int(Number.POSITIVE_INFINITY)).toThrow(ArithmeticError);
    expect(() => int(Number.NaN)).toThrow(ArithmeticError);
  });
});
