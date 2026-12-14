const PY_WHITESPACE = "\t\n\v\f\r\x1c\x1d\x1e\x1f \x85\xa0                　";

export function strip(text: string, chars: string = PY_WHITESPACE): string {
  const codePoints = [...text];
  let start = 0;
  let end = codePoints.length;
  while (start < end && chars.includes(codePoints[start] as string)) start++;
  while (end > start && chars.includes(codePoints[end - 1] as string)) end--;
  return codePoints.slice(start, end).join("");
}

export function len(text: string): number {
  return [...text].length;
}

export function rjust(value: string | number, width: number): string {
  const text = String(value);
  return " ".repeat(Math.max(width - len(text), 0)) + text;
}

export function ljust(value: string | number, width: number): string {
  const text = String(value);
  return text + " ".repeat(Math.max(width - len(text), 0));
}

export class ArithmeticError extends Error {}

export function int(value: number): number {
  if (!Number.isFinite(value)) throw new ArithmeticError(`cannot convert ${value} to int`);
  const truncated = Math.trunc(value);
  return truncated === 0 ? 0 : truncated;
}

export class IndexError extends Error {}
