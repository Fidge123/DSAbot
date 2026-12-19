import { type Dice, isBotch, isCriticalSuccess } from "./dice.ts";
import type { GenericSpec, SkillSpec } from "./parse.ts";

export type Verdict = "critical" | "botch" | "passed" | "failed";
export type AttributeVerdict = Verdict | "unconfirmedCritical" | "unconfirmedBotch";

/** Effective attribute values. */
export function eav(attributes: readonly number[], modifier: number): number[] {
  return attributes.map((attribute) => attribute + modifier);
}

export function isImpossible(eav: readonly number[]): boolean {
  return eav.some((value) => value <= 0);
}

function allPassed(eav: readonly number[], { rolls }: Dice): boolean {
  return rolls.every((roll, i) => roll <= (eav[i] ?? Number.POSITIVE_INFINITY));
}

export function genericVerdict(eav: readonly number[], dice: Dice): Verdict {
  if (isCriticalSuccess(dice)) return "critical";
  if (isBotch(dice)) return "botch";
  return allPassed(eav, dice) ? "passed" : "failed";
}

export function attributeVerdict(eav: readonly number[], dice: Dice): AttributeVerdict {
  const value = eav[0] as number;
  const confirmation = dice.confirmation as number;
  if (isCriticalSuccess(dice)) return confirmation <= value ? "critical" : "unconfirmedCritical";
  if (isBotch(dice)) return confirmation > value ? "botch" : "unconfirmedBotch";
  return allPassed(eav, dice) ? "passed" : "failed";
}

export function diffs(eav: readonly number[], { rolls }: Dice): number[] {
  return rolls.slice(0, eav.length).map((roll, i) => Math.min((eav[i] ?? roll) - roll, 0));
}

export function skillPoints(spec: Pick<SkillSpec, "sr" | "modifierFP">, eav: readonly number[], dice: Dice): number {
  return spec.sr + diffs(eav, dice).reduce((sum, diff) => sum + diff, 0) + spec.modifierFP;
}

export function skillVerdict(skillPoints: number, dice: Dice): Verdict {
  if (isCriticalSuccess(dice)) return "critical";
  if (isBotch(dice)) return "botch";
  return skillPoints < 0 ? "failed" : "passed";
}

export function singleVerdict(spec: GenericSpec | SkillSpec, eav: readonly number[], dice: Dice): AttributeVerdict {
  if (spec.kind === "SkillCheck") return skillVerdict(skillPoints(spec, eav, dice), dice);
  return spec.kind === "AttributeCheck" ? attributeVerdict(eav, dice) : genericVerdict(eav, dice);
}

/** Quality level, from 1 to 6. */
export function ql(skillPoints: number): number {
  return Math.min(Math.floor(Math.max(skillPoints - 1, 0) / 3) + 1, 6);
}

export function isRoutine(spec: Pick<SkillSpec, "attributes" | "sr">, modifier: number): boolean {
  return spec.attributes.every((attribute) => attribute >= 13) && spec.sr >= 10 + 3 * -modifier;
}

export function routineSkillPoints(sr: number): number {
  return sr - Math.floor(sr / 2);
}
