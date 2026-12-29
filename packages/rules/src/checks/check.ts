import type { Rng } from "../rng.ts";
import { type Dice, rerollDie, rollDice } from "./dice.ts";
import { diffs, eav, isImpossible, type SkillOutcome, skillOutcome, verdict } from "./evaluate.ts";
import { type CheckSpec, type CumulativeSpec, type GenericSpec, refusal, type SkillSpec } from "./parse.ts";

export type SingleCheck = (GenericSpec | SkillSpec) & { dice: Dice };

export interface Round {
  eav: number[];
  dice: Dice;
  /** Null when the round was impossible. */
  outcome: SkillOutcome | null;
}

export interface CumulativeCheck extends CumulativeSpec {
  /** The rounds to show; force() clears them, so a forced check shows only its summary. */
  rounds: Round[];
  roundsPlayed: number;
  totalQl: number;
}

export type CheckState = SingleCheck | CumulativeCheck;

function playRounds(spec: CumulativeSpec, rng: Rng): CumulativeCheck {
  const rounds: Round[] = [];
  let { modifier } = spec;
  let totalQl = 0;
  while (totalQl < 10 && rounds.length < spec.tries) {
    const values = eav({ attributes: spec.attributes, modifier });
    const dice = rollDice(values.length, rng);
    const outcome = isImpossible(values) ? null : skillOutcome(spec, values, dice);
    rounds.push({ eav: values, dice, outcome });
    if (!outcome) break;
    totalQl += outcome.ql;
    if (outcome.verdict === "critical") modifier = spec.modifier;
    if (outcome.verdict === "failed") modifier -= 1;
    if (outcome.verdict === "botch") {
      totalQl = 0;
      break;
    }
  }
  return { ...spec, rounds, roundsPlayed: rounds.length, totalQl };
}

export function repeat(spec: CheckSpec, rng: Rng): CheckState {
  if (spec.kind === "CumulativeCheck") return playRounds(spec, rng);
  return { ...spec, dice: rollDice(spec.attributes.length, rng) };
}

export function retry(check: CheckState, rng: Rng): CheckState {
  return repeat({ ...check, modifier: check.modifier - 1 }, rng);
}

/** The check, or why it is not rolled. */
export function createCheck(spec: CheckSpec, rng: Rng): CheckState | string {
  return refusal(spec) ?? repeat(spec, rng);
}

/** Null for a check without a skill rating. */
export function force(check: CheckState): CheckState | null {
  if (check.kind === "CumulativeCheck") return { ...check, rounds: [] };
  return check.kind === "SkillCheck" ? { ...check, forced: true } : null;
}

export function reroll(check: SingleCheck, i: number, rng: Rng, keepBetter = false): SingleCheck {
  return { ...check, dice: rerollDie(check.dice, i, rng, keepBetter) };
}

export function incompetentDie(check: SingleCheck): number {
  const values = eav(check);
  const pairs = check.dice.rolls.map((roll, i) => ({ i, roll, eav: values[i] ?? 0 }));
  const best = pairs.reduce((prev, curr) => {
    if (prev.roll !== curr.roll) return prev.roll < curr.roll ? prev : curr;
    return curr.eav < prev.eav ? curr : prev;
  });
  return best.i;
}

/** A routine check shows its result without dice until it is forced. */
export function showsRoutine(check: CheckState): boolean {
  if (check.kind !== "SkillCheck" || check.forced) return false;
  return check.attributes.every((attribute) => attribute >= 13) && check.sr >= Math.max(10 - 3 * check.modifier, 1);
}

/** An impossible check never shows its dice. */
export function showsImpossible(check: CheckState): boolean {
  return isImpossible(eav(check));
}

/** The dice above their EEW, or null for a check that did not fail. */
export function failedDice(check: SingleCheck): number[] | null {
  if (showsRoutine(check) || showsImpossible(check) || verdict(check) !== "failed") return null;
  return diffs(eav(check), check.dice).flatMap((diff, i) => (diff < 0 ? [i] : []));
}
