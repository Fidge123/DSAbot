import type { Rng } from "../rng.ts";
import { alignRight } from "../strings.ts";

export interface Dice {
  readonly rolls: readonly number[];
  /** Drawn when a single die shows a 1 or a 20. */
  readonly confirmation: number | undefined;
}

function confirmed(rolls: readonly number[], rng: Rng): Dice {
  const dice: Dice = { rolls, confirmation: undefined };
  const needsConfirmation = rolls.length === 1 && (isCriticalSuccess(dice) || isBotch(dice));
  return needsConfirmation ? { rolls, confirmation: rng.int(1, 20) } : dice;
}

export function rollDice(count: number, rng: Rng): Dice {
  const rolls: number[] = [];
  for (let i = 0; i < count; i++) rolls.push(rng.int(1, 20));
  return confirmed(rolls, rng);
}

/** With keepBetter, a higher new roll is drawn but the old die stays. */
export function rerollDie(dice: Dice, i: number, rng: Rng, keepBetter = false): Dice {
  const current = dice.rolls[i];
  if (current === undefined) throw new RangeError(`there is no die ${i + 1}`);
  const roll = rng.int(1, 20);
  if (keepBetter && roll >= current) return dice;
  return confirmed(dice.rolls.with(i, roll), rng);
}

export function isCriticalSuccess({ rolls }: Dice): boolean {
  const ones = rolls.filter((roll) => roll === 1).length;
  return (rolls.length === 3 && ones >= 2) || (rolls.length === 1 && rolls[0] === 1);
}

export function isBotch({ rolls }: Dice): boolean {
  const twenties = rolls.filter((roll) => roll === 20).length;
  return (rolls.length === 3 && twenties >= 2) || (rolls.length === 1 && rolls[0] === 20);
}

export function formatDice({ rolls, confirmation }: Dice): string {
  if (confirmation !== undefined) return `${alignRight(rolls[0] as number, 4)} --> ${confirmation}`;
  return formatColumns(rolls);
}

export function formatColumns(values: readonly number[]): string {
  return values.map((value) => alignRight(value, 4)).join("");
}
