import * as fc from "fast-check";
import { describe, expect, test } from "vitest";
import {
  type CheckState,
  type CumulativeCheck,
  createCheck,
  force,
  repeat,
  reroll,
  retry,
  type SingleCheck,
} from "../src/checks/check.ts";
import { isBotch, isCriticalSuccess, rerollDie, rollDice } from "../src/checks/dice.ts";
import { renderCheck } from "../src/checks/format.ts";
import { type CheckSpec, parseCheck } from "../src/checks/parse.ts";
import type { Rng } from "../src/rng.ts";

function dice(values: number[]): Rng {
  let i = 0;
  return { int: (min, max) => Math.min(Math.max(values[i++ % values.length] ?? min, min), max) };
}

const roll = (text: string, rng: Rng) => createCheck(parseCheck(text) as CheckSpec, rng) as CheckState;

const d20 = fc.integer({ min: 1, max: 20 });

describe("skill checks", () => {
  test.each([
    ["12,12,12@4 -2FP", [12, 12, 15], "= 1 FP - 2 = -1 FP\nBestanden mit QS 1\n"],
    ["12,12,12@30", [5], "= 30 FP\nBestanden mit QS 6\n"],
    ["12,12,12@20 +2FP", [20, 20, 5], "= 4 FP\nPatzer! - Automatisch nicht bestanden\n(+ 2 FP nur bei gelungener Probe)\n"],
    ["12,12,12@4 +2FP", [1, 1, 14], "= 2 FP + 2 = 4 FP\nKritischer Erfolg! Bestanden mit QS 2\n"],
    ["14,14,14@12 +2FP", [], "\nRoutineprobe: 6 FP + 2 = 8 FP = QS 3\n"],
    ["14,14,14@1 +4", [], "\nRoutineprobe: 1 FP = QS 1\n"],
    ["14,14,14@0 +4", [10], "= 0 FP\nBestanden mit QS 1\n"],
    ["13,13,13@10", [], "\nRoutineprobe: 5 FP = QS 2\n"],
    ["13", [13], "\nBestanden\n"],
    ["13", [1, 13], "\nKritischer Erfolg!\n"],
    ["13", [20, 13], "\nUnbestätigter Patzer\n"],
    ["S5x1h 12,12,12@1", [5], "\nProbe fehlgeschlagen nach 5 Runden"],
    ["S2x1h 12,12,12@9", [5], "\nTeilerfolg"],
    ["S2x1h 12,12,12@9 +1FP", [12, 12, 15, 1, 1, 16], "= 5FP + 1  Kritischer Erfolg! QS2 verdoppelt = QS4\n\nTeilerfolg"],
    ["S1x1h 12,12,12@4 +2FP", [12, 12, 17], "=-1FP  Nicht bestanden\n"],
  ])("%s with %j shows how the result came about", (text, rolls, result) => {
    expect(renderCheck(roll(text, dice(rolls))).text).toContain(result);
  });

  test("an impossible check shows no dice and records none", () => {
    const { text, records } = renderCheck(roll("12,12,3@4 -3", dice([5])));
    expect(text).toContain("EEW:   9   9   0\nProbe nicht möglich\n");
    expect(records).toEqual([]);
  });

  test("a routine check needs no dice until it is forced, and then stays forced", () => {
    const check = roll("14 14 15 @ 17", dice([5]));
    expect(renderCheck(check)).toEqual({ text: expect.stringContaining("Routineprobe: 9 FP = QS 3"), records: [] });
    const forced = force(check) as CheckState;
    expect(renderCheck(forced)).toMatchObject({
      text: expect.stringContaining("Würfel"),
      records: [{ rollType: "SkillCheck", rolls: [5, 5, 5], sides: 20 }],
    });
    for (const again of [repeat, retry]) expect(renderCheck(again(forced, dice([5]))).text).toContain("Würfel");
  });
});

describe("dice of a check", () => {
  test("two 20s of three dice are a botch, two 1s a critical success", () => {
    fc.assert(
      fc.property(d20, fc.integer({ min: 0, max: 2 }), (other, position) => {
        const botch = [20, 20, 20];
        botch[position] = other;
        expect(isBotch(rollDice(3, dice(botch)))).toBe(true);
        const crit = [1, 1, 1];
        crit[position] = other;
        expect(isCriticalSuccess(rollDice(3, dice(crit)))).toBe(true);
      }),
    );
  });

  test("a single 1 or 20 draws a confirmation roll", () => {
    expect(rollDice(1, dice([1, 7]))).toEqual({ rolls: [1], confirmation: 7 });
    expect(rollDice(1, dice([12])).confirmation).toBeUndefined();
  });

  test("rerolling a die that does not exist fails without drawing", () => {
    let drawn = 0;
    const rng: Rng = { int: () => ++drawn };
    expect(() => rerollDie(rollDice(2, rng), 2, rng)).toThrow(RangeError);
    expect(drawn).toBe(2);
  });

  test("a reroll of a single die confirms a new 1 or 20 and drops an old confirmation", () => {
    const rng = dice([8, 20, 15, 1, 3]);
    let rolls = rollDice(1, rng);
    rolls = rerollDie(rolls, 0, rng);
    expect(rolls).toEqual({ rolls: [20], confirmation: 15 });
    rolls = rerollDie(rolls, 0, rng);
    expect(rolls).toEqual({ rolls: [1], confirmation: 3 });
    rolls = rerollDie(rolls, 0, rng);
    expect(rolls).toEqual({ rolls: [8], confirmation: undefined });
  });

  test("an attribute check rerolled into a 1 or 20 is confirmed", () => {
    const rng = dice([5, 1, 9]);
    const check = roll("12", rng);
    expect(renderCheck(check).text).toMatch(/\nBestanden\n/);
    expect(renderCheck(reroll(check as SingleCheck, 0, rng)).text).toMatch(/\nKritischer Erfolg!\n/);
  });

  test("keeping the better roll keeps the lower value", () => {
    const rng = dice([10, 10, 10, 15, 4]);
    const rolls = rerollDie(rerollDie(rollDice(3, rng), 0, rng, true), 1, rng, true);
    expect(rolls.rolls).toEqual([10, 4, 10]);
  });
});

describe("cumulative checks", () => {
  test("show only the summary once forced, as the Python bot did", () => {
    const check = roll("S2x1h 12,12,12@4", dice([5, 5, 5]));
    expect(renderCheck(check).records).toHaveLength(2);
    const forced = renderCheck(force(check) as CheckState);
    expect(forced.text).not.toMatch(/Runde +\d+:/);
    expect(forced.text).toContain("nach 2 Runden (2h)");
    expect(forced.records).toEqual([]);
  });

  test("stop after a botch and report the elapsed time", () => {
    const check = roll("S5x2h 12,12,12@4", dice([20, 20, 3]));
    expect(check.kind).toBe("CumulativeCheck");
    const { text } = renderCheck(check);
    expect(text).toContain("Patzer!");
    expect(text).toContain("Probe fehlgeschlagen nach 1 Runde (2h)");
  });

  test("a critical success ends the penalties of earlier failures", () => {
    const check = roll("S3x1h 12,12,12@4", dice([12, 12, 17, 1, 1, 13])) as CumulativeCheck;
    expect(check.rounds.map((round) => round.eav[0])).toEqual([12, 11, 12]);
  });

  test("end at the first round that is not possible", () => {
    const check = roll("S100x1h 1,1,1@2", dice([10])) as CumulativeCheck;
    expect(check.rounds.map((round) => round.outcome?.verdict ?? null)).toEqual(["failed", null]);
    expect(renderCheck(check).text).toContain("Probe fehlgeschlagen nach 2 Runden (2h)");
  });
});

test("any message either creates a check or none, without throwing", () => {
  fc.assert(
    fc.property(fc.string({ unit: fc.constantFrom(..."0123456789 ,@+-!fFsSxX*abcFP\n") }), (text) => {
      const spec = parseCheck(text);
      if (spec) createCheck(spec, dice([10]));
    }),
  );
});

describe("parsing", () => {
  test.each([
    [Array(10).fill(12).join(","), Array(11).fill(12).join(","), "Eine Probe hat höchstens 10 Eigenschaften."],
    [Array(10).fill(12).join(" "), Array(11).fill(12).join(" "), "Eine Probe hat höchstens 10 Eigenschaften."],
    ["100 Klettern", "101 Klettern", "Eine Eigenschaft hat höchstens den Wert 100."],
    ["12,100,12", "12,101,12", "Eine Eigenschaft hat höchstens den Wert 100."],
    ["12,12,100@5", "12,12,101@5", "Eine Eigenschaft hat höchstens den Wert 100."],
    ["S100x1h 12,12,100@5", "S100x1h 12,12,101@5", "Eine Eigenschaft hat höchstens den Wert 100."],
    ["S100x1h 12,12,12@5", "S101x1h 12,12,12@5", "Eine Sammelprobe hat höchstens 100 Versuche."],
    ["S7x1000min 12,12,12@5", "S7x1001min 12,12,12@5", "Ein Versuch einer Sammelprobe dauert höchstens 1000 Zeiteinheiten."],
    ["12,12,12@100", "12,12,12@101", "Ein Fertigkeitswert hat höchstens den Wert 100."],
    ["S7x1h 12,12,12@100", "S7x1h 12,12,12@101", "Ein Fertigkeitswert hat höchstens den Wert 100."],
    ["12 -100", "12 -101", "Ein Modifikator liegt zwischen -100 und +100."],
    ["12,12 +60 +40", "12,12 +60 +41", "Ein Modifikator liegt zwischen -100 und +100."],
    ["12,12,12@5 +100", `12,12,12@5 +${"9".repeat(400)}`, "Ein Modifikator liegt zwischen -100 und +100."],
    ["12 +1", `12 +${"9".repeat(400)} -${"9".repeat(400)}`, "Ein Modifikator liegt zwischen -100 und +100."],
    ["12,12,12@5 -100FP", "12,12,12@5 -101FP", "Ein FP-Modifikator liegt zwischen -100 und +100."],
    ["S7x1h 12,12,12@5 +100FP", "S7x1h 12,12,12@5 +101fp", "Ein FP-Modifikator liegt zwischen -100 und +100."],
  ])("%s is a check, %s is refused", (allowed, refused, reason) => {
    expect(roll(allowed, dice([5]))).toHaveProperty("kind");
    expect(roll(refused, dice([5]))).toBe(reason);
  });

  test.each(["15 + 2d6", "15 +2d6", "15 - d6", "15 * 2", "12,12 / 2", "12 + (3)"])(
    "%s is a calculation, not a check",
    (text) => {
      expect(parseCheck(text)).toBeNull();
    },
  );

  test.each([
    ["15 - Klettern", 15, 0, "- Klettern"],
    ["15 + 2 Klettern", 15, 2, "Klettern"],
    ["12,12 - Zechen", 12, 0, "- Zechen"],
  ])("%s is still a check", (text, attribute, modifier, comment) => {
    expect(parseCheck(text)).toMatchObject({ modifier, comment });
    expect((parseCheck(text) as CheckSpec).attributes[0]).toBe(attribute);
  });

  test.each([
    ["Sammelprobe 3 * 30 Min 12 13 14 @ 5", { tries: 3, time: 30, unit: "Min", attributes: [12, 13, 14], sr: 5 }],
    ["S 10 37SR 9,9,17@11 +1FP", { tries: 10, time: 37, unit: "SR", attributes: [9, 9, 17], sr: 11, modifierFP: 1 }],
    ["S5x5KR 12,12,12@2 Wildnisleben", { tries: 5, time: 5, unit: "KR", sr: 2, comment: "Wildnisleben" }],
  ])("%s is a cumulative check", (text, spec) => {
    expect(parseCheck(text)).toMatchObject({ kind: "CumulativeCheck", ...spec });
  });

  test("a cumulative check needs a time unit", () => {
    expect(parseCheck("S5x5 12,12,12@2")).toBeNull();
  });

  test.each([`${"1".repeat(1990)}a`, `S1x${"1".repeat(1980)}`, `S1x1h ${"1".repeat(1980)}a`, `f ${"1".repeat(1990)} @`])(
    "rejects long runs of digits at once: %#",
    (text) => {
      const start = performance.now();
      expect(parseCheck(text)).toBeNull();
      expect(performance.now() - start).toBeLessThan(100);
    },
  );
});
