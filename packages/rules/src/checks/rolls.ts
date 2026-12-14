import { IndexError, rjust } from "../py.ts";
import type { Rng } from "../rng.ts";

/** The d20 rolls of a check, ported from bot/checks/check_roll.py. */
export class CheckRolls {
  readonly rolls: number[];
  confirmationRoll: number | undefined;
  private readonly rng: Rng;

  constructor(num: number, rng: Rng) {
    this.rng = rng;
    this.rolls = [];
    for (let i = 0; i < num; i++) this.rolls.push(rng.int(1, 20));
    this.confirm();
  }

  /** A single die that shows 1 or 20 needs a confirmation roll. */
  private confirm(): void {
    this.confirmationRoll = this.length === 1 && (this.criticalSuccess || this.botch) ? this.rng.int(1, 20) : undefined;
  }

  /**
   * Rolls die i again; with keepBetter the lower of both stays.
   * A single die that changes to a 1 or 20 is confirmed again, and one that no longer shows either keeps no confirmation.
   */
  reroll(i: number, keepBetter = false): number {
    const current = this.rolls[i];
    if (current === undefined) throw new IndexError(`list index ${i} out of range`);
    const newRoll = this.rng.int(1, 20);
    if (!keepBetter || newRoll < current) {
      this.rolls[i] = newRoll;
      this.confirm();
    }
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
