import type { SingleCheck } from "./check.ts";
import { type Dice, isBotch, isCriticalSuccess } from "./dice.ts";
import type { CheckSpec, CumulativeSpec, SkillSpec } from "./parse.ts";

type Verdict = "critical" | "botch" | "passed" | "failed";

/** Effective attribute values. */
export function eav({ attributes, modifier }: Pick<CheckSpec, "attributes" | "modifier">): number[] {
  return attributes.map((attribute) => attribute + modifier);
}

export function isImpossible(eav: number[]): boolean {
  return eav.some((value) => value <= 0);
}

/** How far each die is above its EEW, as a negative number. */
export function diffs(eav: number[], { rolls }: Dice): number[] {
  return rolls.map((roll, i) => Math.min((eav[i] ?? roll) - roll, 0));
}

export interface SkillOutcome {
  verdict: Verdict;
  /** What the dice leave of the skill rating. */
  skillPoints: number;
  /** Zero unless the check succeeded. */
  ql: number;
}

export function skillOutcome(spec: SkillSpec | CumulativeSpec, eav: number[], dice: Dice): SkillOutcome {
  const skillPoints = diffs(eav, dice).reduce((sum, diff) => sum + diff, spec.sr);
  const quality = ql(skillPoints + spec.modifierFP);
  if (isCriticalSuccess(dice)) {
    return { verdict: "critical", skillPoints, ql: spec.kind === "CumulativeCheck" ? 2 * quality : quality };
  }
  if (isBotch(dice)) return { verdict: "botch", skillPoints, ql: 0 };
  if (skillPoints < 0) return { verdict: "failed", skillPoints, ql: 0 };
  return { verdict: "passed", skillPoints, ql: quality };
}

export function verdict(check: SingleCheck): Verdict | "unconfirmedCritical" | "unconfirmedBotch" {
  const { kind, dice } = check;
  const values = eav(check);
  if (check.kind === "SkillCheck") return skillOutcome(check, values, dice).verdict;
  const confirmationPassed = (dice.confirmation ?? 0) <= (values[0] ?? 0);
  if (isCriticalSuccess(dice)) return kind === "GenericCheck" || confirmationPassed ? "critical" : "unconfirmedCritical";
  if (isBotch(dice)) return kind === "GenericCheck" || !confirmationPassed ? "botch" : "unconfirmedBotch";
  return diffs(values, dice).every((diff) => diff === 0) ? "passed" : "failed";
}

/** Quality level, from 1 to 6. */
export function ql(skillPoints: number): number {
  return Math.min(Math.max(Math.ceil(skillPoints / 3), 1), 6);
}
