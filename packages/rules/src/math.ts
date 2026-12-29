// Parses the longest valid prefix of a text and ignores the rest.

import type { RollRecord } from "./records.ts";
import type { Rng } from "./rng.ts";

/** A calculation that cannot be done; the message is the reply. */
export class CalcError extends Error {
  override name = "CalcError";
}

/** A text that is no calculation, which gets no reply. */
export class ParseError extends CalcError {
  override name = "ParseError";
}

type Node =
  | { kind: "const"; value: number }
  | { kind: "die"; operand: Node }
  | { kind: "sign"; sign: "+" | "-"; operand: Node }
  | { kind: "dice"; amount: Node; sides: Node[] }
  | { kind: "infix"; first: Node; rest: [op: string, operand: Node][] };

type Parsed = { node: Node; pos: number } | null;

/** Truncates toward zero, without a negative zero. */
export function toInteger(value: number): number {
  if (!Number.isFinite(value)) throw new CalcError("Das Ergebnis ist zu groß.");
  return Math.trunc(value) || 0;
}

const MAX_NUMBER = 1_000_000;
const MAX_DICE = 100;
const MAX_SIDES = 1000;

class Parser {
  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  skip(pos: number): number {
    while (pos < this.text.length && " \t\n\r".includes(this.text.charAt(pos))) pos++;
    return pos;
  }

  op(pos: number, ops: string): { op: string; pos: number } | null {
    const start = this.skip(pos);
    const char = this.text[start];
    return char !== undefined && ops.includes(char) ? { op: char, pos: start + 1 } : null;
  }

  atom(pos: number): Parsed {
    const start = this.skip(pos);
    const digits = /^[0-9]+/.exec(this.text.slice(start));
    if (digits) {
      const value = Number(digits[0]);
      if (value > MAX_NUMBER) throw new CalcError(`Eine Zahl ist höchstens ${MAX_NUMBER}.`);
      return { node: { kind: "const", value }, pos: start + digits[0].length };
    }
    const lpar = this.op(start, "(");
    if (!lpar) return null;
    const inner = this.sum(lpar.pos);
    if (!inner) return null;
    const rpar = this.op(inner.pos, ")");
    return rpar ? { node: inner.node, pos: rpar.pos } : null;
  }

  die(pos: number): Parsed {
    const op = this.op(pos, "dwDW");
    if (op) {
      const operand = this.die(op.pos);
      if (operand) return { node: { kind: "die", operand: operand.node }, pos: operand.pos };
    }
    return this.atom(pos);
  }

  sign(pos: number): Parsed {
    const op = this.op(pos, "+-");
    if (op) {
      const operand = this.sign(op.pos);
      if (operand) return { node: { kind: "sign", sign: op.op as "+" | "-", operand: operand.node }, pos: operand.pos };
    }
    return this.die(pos);
  }

  binary(
    pos: number,
    ops: string,
    next: (pos: number) => Parsed,
  ): { first: Node; rest: [string, Node][]; pos: number } | null {
    const first = next(pos);
    if (!first) return null;
    const rest: [string, Node][] = [];
    let end = first.pos;
    for (;;) {
      const op = this.op(end, ops);
      const operand = op && next(op.pos);
      if (!op || !operand) break;
      rest.push([op.op, operand.node]);
      end = operand.pos;
    }
    return { first: first.node, rest, pos: end };
  }

  dice(pos: number): Parsed {
    const parsed = this.binary(pos, "dwDW", (p) => this.sign(p));
    if (!parsed) return null;
    if (parsed.rest.length === 0) return { node: parsed.first, pos: parsed.pos };
    return { node: { kind: "dice", amount: parsed.first, sides: parsed.rest.map(([, node]) => node) }, pos: parsed.pos };
  }

  infix(pos: number, ops: string, next: (pos: number) => Parsed): Parsed {
    const parsed = this.binary(pos, ops, next);
    if (!parsed) return null;
    if (parsed.rest.length === 0) return { node: parsed.first, pos: parsed.pos };
    return { node: { kind: "infix", first: parsed.first, rest: parsed.rest }, pos: parsed.pos };
  }

  product(pos: number): Parsed {
    return this.infix(pos, "*/", (p) => this.dice(p));
  }

  sum(pos: number): Parsed {
    return this.infix(pos, "+-", (p) => this.product(p));
  }
}

function drawDice(amount: number, sides: number, rng: Rng, rolls: RollRecord[]): number {
  const count = toInteger(amount);
  const faces = toInteger(sides);
  const drawn = rolls.reduce((total, record) => total + record.rolls.length, 0);
  if (drawn + count > MAX_DICE) throw new CalcError(`Ein Wurf hat höchstens ${MAX_DICE} Würfel.`);
  if (faces > MAX_SIDES) throw new CalcError(`Ein Würfel hat höchstens ${MAX_SIDES} Seiten.`);
  if (count > 0 && faces < 1) throw new CalcError("Ein Würfel hat mindestens eine Seite.");
  let aggregate = 0;
  const results: number[] = [];
  for (let i = 0; i < count; i++) {
    const roll = rng.int(1, faces);
    results.push(roll);
    aggregate += roll;
  }
  rolls.push({ rollType: "DiceRoll", rolls: results, sides: faces });
  return aggregate;
}

function evaluate(node: Node, rng: Rng, rolls: RollRecord[]): number {
  switch (node.kind) {
    case "const":
      return node.value;
    case "die":
      return drawDice(1, evaluate(node.operand, rng, rolls), rng, rolls);
    case "sign":
      return (node.sign === "-" ? -1 : 1) * evaluate(node.operand, rng, rolls);
    case "dice": {
      const amount = evaluate(node.amount, rng, rolls);
      let result = 0;
      for (const sides of node.sides) result = drawDice(amount, evaluate(sides, rng, rolls), rng, rolls);
      return result;
    }
    case "infix": {
      let result = evaluate(node.first, rng, rolls);
      for (const [op, operand] of node.rest) {
        const value = evaluate(operand, rng, rolls);
        if (op === "+") result += value;
        else if (op === "-") result -= value;
        else if (op === "*") result *= value;
        else {
          if (value === 0) throw new CalcError("Durch 0 kann nicht geteilt werden.");
          result /= value;
        }
      }
      return result;
    }
  }
}

/** The calculation at the start of the text, up to its end. */
export function calc(text: string, rng: Rng): { value: number; rolls: RollRecord[]; end: number } {
  const parsed = new Parser(text).sum(0);
  if (!parsed) throw new ParseError(`cannot parse ${JSON.stringify(text)}`);
  const rolls: RollRecord[] = [];
  return { value: evaluate(parsed.node, rng, rolls), rolls, end: parsed.pos };
}
