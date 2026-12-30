import type { Rng } from "../rng.ts";

export interface Dice {
  rolls: number[];
  /** Only for a single die that shows a 1 or 20. */
  confirmation: number | undefined;
}

function confirmed(rolls: number[], rng: Rng): Dice {
  const dice: Dice = { rolls, confirmation: undefined };
  const needsConfirmation = rolls.length === 1 && (isCriticalSuccess(dice) || isBotch(dice));
  return needsConfirmation ? { rolls, confirmation: rng.int(1, 20) } : dice;
}

export function rollDice(count: number, rng: Rng): Dice {
  const rolls = Array.from({ length: count }, () => rng.int(1, 20));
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

/** Two of three dice or a single die show the value. */
function isSpecial({ rolls }: Dice, value: number): boolean {
  const count = rolls.filter((roll) => roll === value).length;
  return (rolls.length === 3 && count >= 2) || (rolls.length === 1 && count === 1);
}

export function isCriticalSuccess(dice: Dice): boolean {
  return isSpecial(dice, 1);
}

export function isBotch(dice: Dice): boolean {
  return isSpecial(dice, 20);
}
