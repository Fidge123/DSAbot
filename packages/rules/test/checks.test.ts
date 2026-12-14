import fc from "fast-check";
import { describe, expect, test } from "vitest";
import { CheckRolls, CumulativeCheck, createCheck, IndexError, type Rng, SkillCheck } from "../src/index.ts";

/** Draws the given values, then cycles through them. */
function dice(values: number[]): Rng {
  let i = 0;
  return { int: (min, max) => Math.min(Math.max(values[i++ % values.length] ?? min, min), max) };
}

const d20 = fc.integer({ min: 1, max: 20 });
const skillInput = fc.record({
  attributes: fc.tuple(d20, d20, d20),
  sr: fc.integer({ min: 0, max: 20 }),
  modifier: fc.integer({ min: -6, max: 6 }),
  fp: fc.integer({ min: -3, max: 3 }),
  rolls: fc.array(d20, { minLength: 3, maxLength: 3 }),
});

type SkillInput = { attributes: number[]; sr: number; modifier: number; fp: number; rolls: number[] };

function skillCheck({ attributes, sr, modifier, fp, rolls }: SkillInput) {
  const mod = modifier === 0 ? "" : ` ${modifier > 0 ? "+" : ""}${modifier}`;
  const fpMod = fp === 0 ? "" : ` ${fp > 0 ? "+" : ""}${fp}FP`;
  const check = createCheck(`force ${attributes.join(",")} @ ${sr}${mod}${fpMod}`, dice(rolls));
  expect(check).toBeInstanceOf(SkillCheck);
  return check as SkillCheck;
}

describe("skill checks", () => {
  test("passed checks have a quality level from 1 to 6", () => {
    fc.assert(
      fc.property(skillInput, (input) => {
        const text = skillCheck(input).render(() => {});
        const ql = /QS (\d+)/.exec(text);
        if (ql) expect(Number(ql[1])).toBeGreaterThanOrEqual(1);
        if (ql) expect(Number(ql[1])).toBeLessThanOrEqual(6);
      }),
    );
  });

  test("skill points never exceed the skill rating plus the FP modifier", () => {
    fc.assert(
      fc.property(skillInput, (input) => {
        const check = skillCheck(input);
        expect(check.skillPoints).toBeLessThanOrEqual(check.sr + check.modifierFP);
      }),
    );
  });

  test("impossible checks show no dice and record none", () => {
    fc.assert(
      fc.property(skillInput, (input) => {
        const check = skillCheck(input);
        const recorded: number[][] = [];
        const text = check.render((_type, rolls) => recorded.push(rolls));
        if (check.impossible()) {
          expect(text).not.toContain("Würfel");
          expect(recorded).toEqual([]);
        } else {
          expect(recorded).toEqual([check.rolls.rolls]);
        }
      }),
    );
  });

  test("a routine check needs no dice until it is forced, and then stays forced", () => {
    const check = createCheck("14 14 15 @ 17 -2", dice([5])) as SkillCheck;
    expect(check.render(() => {})).toContain("Routineprobe: 9 FP = QS 3");
    check.force();
    expect(check.render(() => {})).toContain("Würfel");
    expect(check.render(() => {})).toContain("Würfel");
  });
});

describe("dice of a check", () => {
  test("two 20s of three dice are a botch, two 1s a critical success", () => {
    fc.assert(
      fc.property(d20, fc.integer({ min: 0, max: 2 }), (other, position) => {
        const botch = [20, 20, 20];
        botch[position] = other;
        expect(new CheckRolls(3, dice(botch)).botch).toBe(true);
        const crit = [1, 1, 1];
        crit[position] = other;
        expect(new CheckRolls(3, dice(crit)).criticalSuccess).toBe(true);
      }),
    );
  });

  test("a single 1 or 20 draws a confirmation roll", () => {
    expect(new CheckRolls(1, dice([1, 7])).toString()).toBe("   1 --> 7");
    expect(new CheckRolls(1, dice([12])).confirmationRoll).toBeUndefined();
  });

  test("rerolling a die that does not exist fails without drawing", () => {
    let drawn = 0;
    const rolls = new CheckRolls(2, { int: () => ++drawn });
    expect(() => rolls.reroll(2)).toThrow(IndexError);
    expect(drawn).toBe(2);
  });

  test("a reroll of a single die confirms a new 1 or 20 and drops an old confirmation", () => {
    const rolls = new CheckRolls(1, dice([8, 20, 15, 1, 3]));
    expect(rolls.confirmationRoll).toBeUndefined();
    rolls.reroll(0);
    expect(rolls.toString()).toBe("  20 --> 15");
    rolls.reroll(0);
    expect(rolls.toString()).toBe("   1 --> 3");
    rolls.reroll(0);
    expect(rolls.toString()).toBe("   8");
  });

  test("an attribute check rerolled into a 1 or 20 is confirmed", () => {
    // Python failed here: the confirmation roll only existed when the first roll needed one.
    const check = createCheck("12", dice([5, 1, 9]));
    expect(check?.result()).toBe("Bestanden");
    check?.rolls.reroll(0);
    expect(check?.result()).toBe("Kritischer Erfolg!");
  });

  test("keeping the better roll keeps the lower value", () => {
    const rolls = new CheckRolls(3, dice([10, 10, 10, 15, 4]));
    rolls.reroll(0, true);
    rolls.reroll(1, true);
    expect(rolls.rolls).toEqual([10, 4, 10]);
  });
});

describe("cumulative checks", () => {
  test("stop after a botch and report the elapsed time", () => {
    const check = createCheck("S5x2h 12,12,12@4", dice([20, 20, 3])) as CumulativeCheck;
    expect(check).toBeInstanceOf(CumulativeCheck);
    const text = check.render(() => {});
    expect(text).toContain("Patzer!");
    expect(text).toContain("Probe fehlgeschlagen nach 1 Runden (2h)");
  });

  test("never run more rounds than allowed", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 12 }), fc.array(d20, { minLength: 3, maxLength: 30 }), (tries, rolls) => {
        const check = createCheck(`S${tries}x1KR 12,12,12@6`, dice(rolls)) as CumulativeCheck;
        check.render(() => {});
        expect(check.round).toBeLessThanOrEqual(tries);
      }),
    );
  });
});

test("any message either creates a check or none, without throwing", () => {
  fc.assert(
    fc.property(fc.string({ unit: fc.constantFrom(..."0123456789 ,@+-!fFsSxX*abcFP\n") }), (text) => {
      createCheck(text, dice([10]));
    }),
  );
});
