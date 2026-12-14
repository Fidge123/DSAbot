// Dice arithmetic such as `3d6+2`, ported from bot/string_math.py.
// The grammar mirrors pyparsing's infix_notation there, from the tightest binding level:
//   unary d/w (right), unary +/- (right), binary d/w (left), * and / (left), + and - (left).
// Like parse_string without parse_all, it parses the longest valid prefix and ignores the rest.

import { ArithmeticError, int } from "./py.ts";
import { EmptyRangeError, type Rng } from "./rng.ts";

export type Rolls = [sides: number, results: number[]][];

type Node =
  | { kind: "const"; value: number }
  | { kind: "die"; operand: Node }
  | { kind: "sign"; sign: "+" | "-"; operand: Node }
  | { kind: "dice"; operands: Node[] }
  | { kind: "infix"; first: Node; rest: [op: string, operand: Node][] };

type Parsed = { node: Node; pos: number } | null;

export class ParseError extends Error {}

/** More dice than this cannot fit in one Discord message, which the Python bot then fails to send. */
const MAX_DICE = 1000;

class Parser {
  readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  /** pyparsing skips this whitespace before every token. */
  skip(pos: number): number {
    while (pos < this.text.length && " \t\n\r".includes(this.text[pos] as string)) pos++;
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
      if (!Number.isFinite(value)) throw new ArithmeticError("int too large to convert to float");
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

  /** Binary levels: one operand, then as many complete (operator, operand) pairs as parse. */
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
    return { node: { kind: "dice", operands: [parsed.first, ...parsed.rest.map(([, node]) => node)] }, pos: parsed.pos };
  }

  product(pos: number): Parsed {
    const parsed = this.binary(pos, "*/", (p) => this.dice(p));
    if (!parsed) return null;
    return parsed.rest.length === 0
      ? { node: parsed.first, pos: parsed.pos }
      : { node: { kind: "infix", first: parsed.first, rest: parsed.rest }, pos: parsed.pos };
  }

  sum(pos: number): Parsed {
    const parsed = this.binary(pos, "+-", (p) => this.product(p));
    if (!parsed) return null;
    return parsed.rest.length === 0
      ? { node: parsed.first, pos: parsed.pos }
      : { node: { kind: "infix", first: parsed.first, rest: parsed.rest }, pos: parsed.pos };
  }
}

function rollDice(amount: number, sides: number, rng: Rng, rolls: Rolls): number {
  const count = int(amount);
  if (count > MAX_DICE) throw new ArithmeticError(`too many dice: ${count}`);
  let aggregate = 0;
  const results: number[] = [];
  for (let i = 0; i < count; i++) {
    const roll = rng.int(1, int(sides));
    results.push(roll);
    aggregate += roll;
  }
  rolls.push([int(sides), results]);
  return aggregate;
}

function evaluate(node: Node, rng: Rng, rolls: Rolls): number {
  switch (node.kind) {
    case "const":
      return node.value;
    case "die":
      return rollDice(1, evaluate(node.operand, rng, rolls), rng, rolls);
    case "sign":
      return (node.sign === "-" ? -1 : 1) * evaluate(node.operand, rng, rolls);
    case "dice": {
      const [amountNode, ...sidesNodes] = node.operands;
      const amount = evaluate(amountNode as Node, rng, rolls);
      let result = 0;
      for (const sidesNode of sidesNodes) result = rollDice(amount, evaluate(sidesNode, rng, rolls), rng, rolls);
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
          if (value === 0) throw new ArithmeticError("float division by zero");
          result /= value;
        }
      }
      return result;
    }
  }
}

/**
 * Evaluates dice arithmetic and returns the result with every group of dice rolled, like calc() in Python.
 * Throws ParseError when no prefix parses, ArithmeticError for division by zero and the like,
 * and EmptyRangeError for dice with fewer than one side.
 */
export function calc(text: string, rng: Rng): { value: number; rolls: Rolls } {
  const parsed = new Parser(text).sum(0);
  if (!parsed) throw new ParseError(`cannot parse ${JSON.stringify(text)}`);
  const rolls: Rolls = [];
  return { value: evaluate(parsed.node, rng, rolls), rolls };
}

/** An Rng for expressions that must not contain dice, such as check modifiers. */
export const noDice: Rng = {
  int() {
    throw new Error("unexpected die in a modifier");
  },
};

export function isCalcError(error: unknown): boolean {
  return error instanceof ParseError || error instanceof ArithmeticError || error instanceof EmptyRangeError;
}
