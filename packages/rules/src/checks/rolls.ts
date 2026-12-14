import { IndexError, rjust } from "../py.ts";
import type { Rng } from "../rng.ts";

/** The d20 rolls of a check, ported from bot/checks/check_roll.py. */
export class CheckRolls {
  readonly rolls: number[];
  readonly confirmationRoll: number | undefined;
  private readonly rng: Rng;

  constructor(num: number, rng: Rng) {
    this.rng = rng;
    this.rolls = [];
    for (let i = 0; i < num; i++) this.rolls.push(rng.int(1, 20));
    // A single die that shows 1 or 20 needs a confirmation roll.
    this.confirmationRoll = num === 1 && (this.criticalSuccess || this.botch) ? rng.int(1, 20) : undefined;
  }

  /** Rolls die i again; with keepBetter the lower of both stays. The new die is drawn before the index is checked. */
  reroll(i: number, keepBetter = false): number {
    const newRoll = this.rng.int(1, 20);
    const current = this.rolls[i];
    if (current === undefined) throw new IndexError(`list index ${i} out of range`);
    if (!keepBetter || newRoll < current) this.rolls[i] = newRoll;
    return newRoll;
  }

  get length(): number {
    return this.rolls.length;
  }

  get criticalSuccess(): boolean {
    const ones = this.rolls.filter((roll) => roll === 1).length;
    return (this.length === 3 && ones >= 2) || (this.length === 1 && this.rolls[0] === 1);
  }

  get botch(): boolean {
    const twenties = this.rolls.filter((roll) => roll === 20).length;
    return (this.length === 3 && twenties >= 2) || (this.length === 1 && this.rolls[0] === 20);
  }

  toString(): string {
    if (this.confirmationRoll !== undefined) return `${rjust(this.rolls[0] as number, 4)} --> ${this.confirmationRoll}`;
    return this.rolls.map((roll) => rjust(roll, 4)).join("");
  }
}

/** Attribute values, printed right-aligned in columns of four like bot/checks/attributes.py. */
export function formatAttributes(values: readonly number[]): string {
  return values.map((value) => rjust(value, 4)).join("");
}
