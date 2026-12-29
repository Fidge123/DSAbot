import type { Rng } from "../rng.ts";
import { type Dice, rerollDie, rollDice } from "./dice.ts";
import { eav, isImpossible, isRoutine, ql, singleVerdict, skillPoints, skillVerdict, type Verdict } from "./evaluate.ts";
import { type CheckSpec, type CumulativeSpec, type GenericSpec, refusal, type SkillSpec } from "./parse.ts";

export interface Round {
  eav: number[];
  dice: Dice;
  /** Null when the round was impossible. */
  outcome: { skillPoints: number; verdict: Verdict } | null;
}

export interface CumulativeRun {
  /** The rounds to show; force() clears them, so a forced check shows only its summary. */
  rounds: Round[];
  roundsPlayed: number;
  totalQl: number;
}

interface BaseState {
  /** For a cumulative check, the modifier every run starts with. */
  readonly modifier: number;
  /** For a cumulative check, the dice drawn after the last round. */
  readonly dice: Dice;
  readonly forced: boolean;
}

export interface SingleCheckState extends BaseState {
  readonly spec: GenericSpec | SkillSpec;
  readonly run: null;
}

export interface CumulativeCheckState extends BaseState {
  readonly spec: CumulativeSpec;
  readonly run: CumulativeRun;
}

export type CheckState = SingleCheckState | CumulativeCheckState;

function playRounds(spec: CumulativeSpec, initialModifier: number, first: Dice, rng: Rng): { run: CumulativeRun; dice: Dice } {
  const rounds: Round[] = [];
  let modifier = initialModifier;
  let totalQl = 0;
  let dice = first;
  while (totalQl < 10 && rounds.length < spec.tries && totalQl >= 0) {
    const values = eav(spec.attributes, modifier);
    let outcome: Round["outcome"] = null;
    if (!isImpossible(values)) {
      const points = skillPoints(spec, values, dice);
      const verdict = skillVerdict(points, dice);
      outcome = { skillPoints: points, verdict };
      if (verdict === "critical") {
        totalQl += ql(points) * 2;
        modifier = initialModifier;
      } else if (verdict === "botch") {
        totalQl = -1;
      } else if (verdict === "failed") {
        modifier -= 1;
      } else {
        totalQl += ql(points);
      }
    }
    rounds.push({ eav: values, dice, outcome });
    dice = rollDice(spec.attributes.length, rng);
    if (!outcome) break;
  }
  return { run: { rounds, roundsPlayed: rounds.length, totalQl }, dice };
}

function roll(spec: CheckSpec, modifier: number, forced: boolean, rng: Rng): CheckState {
  const dice = rollDice(spec.attributes.length, rng);
  if (spec.kind !== "CumulativeCheck") return { spec, modifier, dice, forced, run: null };
  return { spec, modifier, forced, ...playRounds(spec, modifier, dice, rng) };
}

/** The check, or why it is not rolled. */
export function createCheck(spec: CheckSpec, rng: Rng): CheckState | string {
  return refusal(spec) ?? roll(spec, spec.modifier, false, rng);
}

export function retry(state: CheckState, rng: Rng): CheckState {
  return roll(state.spec, state.modifier - 1, state.forced, rng);
}

export function repeat(state: CheckState, rng: Rng): CheckState {
  return roll(state.spec, state.modifier, state.forced, rng);
}

export function force(state: CheckState): CheckState {
  if (state.run === null) return { ...state, forced: true };
  return { ...state, forced: true, run: { ...state.run, rounds: [] } };
}

export function reroll(state: CheckState, i: number, rng: Rng, keepBetter = false): CheckState {
  return { ...state, dice: rerollDie(state.dice, i, rng, keepBetter) };
}

export function incompetentDie(state: CheckState): number {
  const values = eav(state.spec.attributes, state.modifier);
  const pairs = state.dice.rolls.map((roll, i) => ({ i, roll, eav: values[i] ?? 0 }));
  const best = pairs.reduce((prev, curr) => {
    if (prev.roll !== curr.roll) return prev.roll < curr.roll ? prev : curr;
    return curr.eav < prev.eav ? curr : prev;
  });
  return best.i;
}

/** A routine check shows its result without dice until it is forced. */
export function showsRoutine(state: CheckState): boolean {
  const { spec } = state;
  return spec.kind === "SkillCheck" && isRoutine(spec, state.modifier) && !state.forced && !spec.forced;
}

/** An impossible check never shows its dice. */
export function showsImpossible({ spec, modifier }: CheckState): boolean {
  return isImpossible(eav(spec.attributes, modifier));
}

/** The dice above their EEW, or null for a check that did not fail. */
export function failedDice(state: CheckState): number[] | null {
  if (state.run !== null || showsRoutine(state) || showsImpossible(state)) return null;
  const values = eav(state.spec.attributes, state.modifier);
  if (singleVerdict(state.spec, values, state.dice) !== "failed") return null;
  return state.dice.rolls.flatMap((roll, i) => (roll > (values[i] ?? roll) ? [i] : []));
}
