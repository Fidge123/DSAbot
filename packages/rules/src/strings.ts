/** Unicode whitespace plus the separators U+001C to U+001F; unlike String.trim, U+FEFF is kept. */
const WHITESPACE = "\t\n\v\f\r\x1c\x1d\x1e\x1f \x85\xa0                　";

/** Removes the given characters, by default whitespace, from both ends. */
export function trim(text: string, chars: string = WHITESPACE): string {
  const codePoints = [...text];
  let start = 0;
  let end = codePoints.length;
  while (start < end && chars.includes(codePoints[start] as string)) start++;
  while (end > start && chars.includes(codePoints[end - 1] as string)) end--;
  return codePoints.slice(start, end).join("");
}

/** Counts code points, so an umlaut or an emoji is one character, as Discord counts them. */
export function charLength(text: string): number {
  return [...text].length;
}

/** Pads with spaces on the left to the given number of characters, for table columns. */
export function alignRight(value: string | number, width: number): string {
  const text = String(value);
  return " ".repeat(Math.max(width - charLength(text), 0)) + text;
}

/** Pads with spaces on the right to the given number of characters, for table columns. */
export function alignLeft(value: string | number, width: number): string {
  const text = String(value);
  return text + " ".repeat(Math.max(width - charLength(text), 0));
}
