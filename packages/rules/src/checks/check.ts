import type { Rng } from "../rng.ts";
import { type Dice, rerollDie, rollDice } from "./dice.ts";
import { eav, isImpossible, ql, skillPoints, skillVerdict, type Verdict } from "./evaluate.ts";
import { type CheckSpec, type CumulativeSpec, type GenericSpec, parseCheck, type SkillSpec } from "./parse.ts";

export interface Round {
  number: number;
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
  readonly modifier: number;
  readonly dice: Dice;
  readonly forced: boolean;
}

export interface SingleCheckState extends BaseState {
  readonly spec: GenericSpec | SkillSpec;
  readonly run: null;
}

export interface CumulativeCheckState extends BaseState {
  readonly spec: CumulativeSpec;
  /** The modifier every run starts with. */
  readonly modifier: number;
  /** The dice drawn after the last round. */
  readonly dice: Dice;
  readonly run: CumulativeRun;
}

/** Narrow on run, which only a cumulative check has. */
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
    rounds.push({ number: rounds.length + 1, eav: values, dice, outcome });
    dice = rollDice(spec.attributes.length, rng);
  }
  return { run: { rounds, roundsPlayed: rounds.length, totalQl }, dice };
}

function roll(spec: CheckSpec, modifier: number, forced: boolean, rng: Rng): CheckState {
  const dice = rollDice(spec.attributes.length, rng);
  if (spec.kind !== "CumulativeCheck") return { spec, modifier, dice, forced, run: null };
  return { spec, modifier, forced, ...playRounds(spec, modifier, dice, rng) };
}

export function startCheck(spec: CheckSpec, rng: Rng): CheckState {
  return roll(spec, spec.modifier, false, rng);
}

export function createCheck(message: string, rng: Rng): CheckState | null {
  const spec = parseCheck(message);
  return spec && startCheck(spec, rng);
}

/** Rolls again with the modifier lowered by one. */
export function retry(state: CheckState, rng: Rng): CheckState {
  return roll(state.spec, state.modifier - 1, state.forced, rng);
}

export function repeat(state: CheckState, rng: Rng): CheckState {
  return roll(state.spec, state.modifier, state.forced, rng);
}

/** Rolls a routine check instead of taking its fixed result. */
export function force(state: CheckState): CheckState {
  if (state.run === null) return { ...state, forced: true };
  return { ...state, forced: true, run: { ...state.run, rounds: [] } };
}

export function reroll(state: CheckState, i: number, rng: Rng, keepBetter = false): CheckState {
  return { ...state, dice: rerollDie(state.dice, i, rng, keepBetter) };
}

/** The die that incompetence rerolls: the lowest roll, and of those the one with the lowest effective value. */
export function incompetentDie(state: CheckState): number {
  const values = eav(state.spec.attributes, state.modifier);
  const pairs = state.dice.rolls.slice(0, values.length).map((roll, i) => ({ i, roll, eav: values[i] as number }));
  const best = pairs.reduce((prev, curr) => {
    if (prev.roll !== curr.roll) return prev.roll < curr.roll ? prev : curr;
    return curr.eav < prev.eav ? curr : prev;
  });
  return best.i;
}
