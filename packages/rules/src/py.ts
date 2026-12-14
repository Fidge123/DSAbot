// Helpers that reproduce Python's string and number semantics where they differ from JavaScript's.

/** Characters for which Python's str.isspace() is true; str.strip() removes these. */
const PY_WHITESPACE = "\t\n\v\f\r\x1c\x1d\x1e\x1f \x85\xa0                　";

export function strip(text: string, chars: string = PY_WHITESPACE): string {
  const codePoints = [...text];
  let start = 0;
  let end = codePoints.length;
  while (start < end && chars.includes(codePoints[start] as string)) start++;
  while (end > start && chars.includes(codePoints[end - 1] as string)) end--;
  return codePoints.slice(start, end).join("");
}

/** Length in code points, like Python's len(str). */
export function len(text: string): number {
  return [...text].length;
}

/** f"{value:>width}" */
export function rjust(value: string | number, width: number): string {
  const text = String(value);
  return " ".repeat(Math.max(width - len(text), 0)) + text;
}

/** f"{value:<width}" */
export function ljust(value: string | number, width: number): string {
  const text = String(value);
  return text + " ".repeat(Math.max(width - len(text), 0));
}

export class ArithmeticError extends Error {}

/** int(x) for a float: truncates toward zero and fails for infinity and NaN. */
export function int(value: number): number {
  if (!Number.isFinite(value)) throw new ArithmeticError(`cannot convert ${value} to int`);
  const truncated = Math.trunc(value);
  return truncated === 0 ? 0 : truncated;
}

/** Python's IndexError, raised by list access past the end. */
export class IndexError extends Error {}
