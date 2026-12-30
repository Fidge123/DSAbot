import type { RollRecord } from "./records.ts";
import type { Rng } from "./rng.ts";

/** A calculation that cannot be done; the message is the reply. */
export class CalcError extends Error {}

/** Rolls its dice only when called, because text like "+ (d6" may turn out not to belong to the calculation. */
type Term = () => number;

const MAX_NUMBER = 1_000_000;
const MAX_DICE = 100;
const MAX_SIDES = 1000;

/** Each of sum, product, signed, dice, die and atom reads such a term, or returns null if the text has none here. */
class Parser {
  readonly text: string;
  readonly rng: Rng;
  readonly rolls: RollRecord[] = [];
  pos = 0;

  constructor(text: string, rng: Rng) {
    this.text = text;
    this.rng = rng;
  }

  sum(): Term | null {
    return this.infix(/^ *([+-])/, () => this.product());
  }

  product(): Term | null {
    return this.infix(/^ *([*/])/, () => this.signed(() => this.dice()));
  }

  infix(operator: RegExp, next: () => Term | null): Term | null {
    const first = next();
    if (!first) return null;
    const rest = this.rest(operator, next);
    return () => rest.reduce((result, [op, term]) => calculate(result, op, term()), first());
  }

  signed(next: () => Term | null): Term | null {
    const sign = this.take(/^ *([+-])/);
    if (!sign) return next();
    const term = this.signed(next);
    return term && sign === "-" ? () => -term() : term;
  }

  /** "2d6d4" rolls both groups, but only the last one counts. */
  dice(): Term | null {
    const amount = this.die();
    if (!amount) return null;
    const groups = this.rest(/^ *([dw])/i, () => this.signed(() => this.die()));
    if (groups.length === 0) return amount;
    return () => {
      const count = amount();
      return groups.map(([, sides]) => this.roll(count, sides())).at(-1) ?? 0;
    };
  }

  die(): Term | null {
    if (!this.take(/^ *([dw])/i)) return this.atom();
    const sides = this.die();
    return sides && (() => this.roll(1, sides()));
  }

  atom(): Term | null {
    const digits = this.take(/^ *([0-9]+)/);
    if (digits) {
      const value = Number(digits);
      if (value > MAX_NUMBER) throw new CalcError(`Eine Zahl ist höchstens ${MAX_NUMBER}.`);
      return () => value;
    }
    const inner = this.take(/^ *(\()/) ? this.sum() : null;
    return inner && this.take(/^ *(\))/) ? inner : null;
  }

  /** The operators and terms after a first term. */
  rest(operator: RegExp, next: () => Term | null): [op: string, term: Term][] {
    const rest: [string, Term][] = [];
    for (;;) {
      const end = this.pos;
      const op = this.take(operator);
      const term = op && next();
      if (!term) {
        this.pos = end;
        return rest;
      }
      rest.push([op, term]);
    }
  }

  take(token: RegExp): string | undefined {
    const match = token.exec(this.text.slice(this.pos));
    this.pos += match?.[0].length ?? 0;
    return match?.[1];
  }

  roll(amount: number, sides: number): number {
    const count = Math.trunc(amount);
    const faces = Math.trunc(sides);
    const drawn = this.rolls.reduce((total, { rolls }) => total + rolls.length, 0);
    if (drawn + count > MAX_DICE) throw new CalcError(`Ein Wurf hat höchstens ${MAX_DICE} Würfel.`);
    if (faces > MAX_SIDES) throw new CalcError(`Ein Würfel hat höchstens ${MAX_SIDES} Seiten.`);
    if (count > 0 && faces < 1) throw new CalcError("Ein Würfel hat mindestens eine Seite.");
    const rolls = Array.from({ length: count }, () => this.rng.int(1, faces));
    this.rolls.push({ rollType: "DiceRoll", rolls, sides: faces });
    return rolls.reduce((total, roll) => total + roll, 0);
  }
}

function calculate(a: number, op: string, b: number): number {
  if (op === "+") return a + b;
  if (op === "-") return a - b;
  if (op === "*") return a * b;
  if (b === 0) throw new CalcError("Durch 0 kann nicht geteilt werden.");
  return a / b;
}

/** The calculation at the start of the text, up to its end, or null if there is none. */
export function calc(text: string, rng: Rng): { value: number; rolls: RollRecord[]; end: number } | null {
  const parser = new Parser(text, rng);
  const term = parser.sum();
  return term && { value: term(), rolls: parser.rolls, end: parser.pos };
}
