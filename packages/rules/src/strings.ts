/** Counts code points, so an umlaut or an emoji is one character, as Discord counts them. */
export function charLength(text: string): number {
  return [...text].length;
}

export function alignRight(value: string | number, width: number): string {
  const text = String(value);
  return " ".repeat(Math.max(width - charLength(text), 0)) + text;
}

export function alignLeft(value: string | number, width: number): string {
  const text = String(value);
  return text + " ".repeat(Math.max(width - charLength(text), 0));
}
