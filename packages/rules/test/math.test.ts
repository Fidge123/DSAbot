import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import { diceRoll } from "../src/diceRoll.ts";
import { CalcError, calc, ParseError, toInteger } from "../src/math.ts";
import type { Rng } from "../src/rng.ts";

function fixed(...values: number[]): Rng {
  return { int: (min, max) => Math.min(Math.max(values.shift() ?? min, min), max) };
}

const dice = (sides: number, rolls: number[]) => ({ rollType: "DiceRoll", rolls, sides });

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
    expect(calc("2d6+d4", fixed(3, 5, 2))).toMatchObject({
      value: 10,
      rolls: [dice(6, [3, 5]), dice(4, [2])],
    });
  });

  test("chained dice roll every group but keep the last", () => {
    expect(calc("2d6d4", fixed(1, 2, 3, 4))).toMatchObject({
      value: 7,
      rolls: [dice(6, [1, 2]), dice(4, [3, 4])],
    });
  });

  test("a die can set the sides of another", () => {
    expect(calc("d(d6)", fixed(4, 2))).toMatchObject({
      value: 2,
      rolls: [dice(6, [4]), dice(4, [2])],
    });
  });

  test.each([
    ["", ParseError],
    ["(1+2", ParseError],
    ["abc", ParseError],
    ["4/0", "Durch 0 kann nicht geteilt werden."],
    ["3d0", "Ein Würfel hat mindestens eine Seite."],
    ["d(1-3)", "Ein Würfel hat mindestens eine Seite."],
    ["1000001", "Eine Zahl ist höchstens 1000000."],
    ["9".repeat(400), "Eine Zahl ist höchstens 1000000."],
    ["101d6", "Ein Wurf hat höchstens 100 Würfel."],
    ["60d6+40d6+d6", "Ein Wurf hat höchstens 100 Würfel."],
    ["100d6d6", "Ein Wurf hat höchstens 100 Würfel."],
    ["1d1001", "Ein Würfel hat höchstens 1000 Seiten."],
    ["0d1001", "Ein Würfel hat höchstens 1000 Seiten."],
  ])("%s fails with %o", (text, error) => {
    expect(() => calc(text, fixed())).toThrow(error);
  });

  test("a message rolls up to 100 dice with up to 1000 sides", () => {
    expect(calc("60d1000+40d1000", fixed()).rolls.map(({ rolls }) => rolls.length)).toEqual([60, 40]);
  });

  test("zero dice roll nothing", () => {
    expect(calc("0d0", fixed())).toMatchObject({ value: 0, rolls: [dice(0, [])] });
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
        expect(rolls[0]?.rolls).toHaveLength(n);
      }),
    );
  });

  test("any input over the dice alphabet parses or fails with a calc error", () => {
    fc.assert(
      fc.property(fc.string({ unit: fc.constantFrom(..."0123456789+-*/()dwDW ") }), (text) => {
        try {
          calc(text, fixed());
        } catch (error) {
          expect(error).toBeInstanceOf(CalcError);
        }
      }),
    );
  });
});

describe("toInteger", () => {
  test("truncates toward zero and rejects infinity", () => {
    expect(toInteger(-2.5)).toBe(-2);
    expect(Object.is(toInteger(-0.5), 0)).toBe(true);
    expect(() => toInteger(Number.POSITIVE_INFINITY)).toThrow(CalcError);
    expect(() => toInteger(Number.NaN)).toThrow(CalcError);
  });
});

describe("diceRoll", () => {
  test("rolls and adds", () => {
    expect(diceRoll("2d6+1 Schaden", fixed(3, 5))).toEqual({
      text: " Schaden\n2d6: [3 + 5]\nErgebnis: **9**",
      rolls: [dice(6, [3, 5])],
    });
  });

  test.each(["Dolch", "Wurfmesser", "(Axt)", "2 Orks"])("keeps the comment %s whole", (comment) => {
    expect(diceRoll(`1w6+2 ${comment}`, fixed(3))).toMatchObject({ text: ` ${comment}\n1d6: [3]\nErgebnis: **5**` });
  });

  test("ignores a message that is no calculation", () => {
    expect(diceRoll("dann los", fixed())).toBeNull();
    expect(diceRoll(" ", fixed())).toBeNull();
    expect(diceRoll("w", fixed())).toBeNull();
    expect(diceRoll("Hallo", fixed())).toBeNull();
  });

  test("explains why a calculation cannot be done", () => {
    expect(diceRoll("101d6 Schaden", fixed())).toEqual({ error: "Ein Wurf hat höchstens 100 Würfel." });
    expect(diceRoll("1d1001", fixed())).toEqual({ error: "Ein Würfel hat höchstens 1000 Seiten." });
    expect(diceRoll("4/0", fixed())).toEqual({ error: "Durch 0 kann nicht geteilt werden." });
    expect(diceRoll("1000000*1000000*1000000", fixed())).toEqual({ error: "Das Ergebnis ist zu groß." });
  });

  test("refuses calculations longer than 100 characters", () => {
    const nested = (depth: number) => `${"(".repeat(depth)}1${")".repeat(depth)}`;
    expect(diceRoll(nested(49), fixed())).toEqual({ text: " \n\nErgebnis: **1**", rolls: [] });
    expect(diceRoll(nested(50), fixed())).toEqual({ error: "Eine Rechnung hat höchstens 100 Zeichen." });
    expect(diceRoll(nested(5000), fixed())).toEqual({ error: "Eine Rechnung hat höchstens 100 Zeichen." });
  });
});
