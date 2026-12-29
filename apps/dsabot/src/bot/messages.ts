export const MAX_MESSAGE = 2000;
const FENCE = "```";
const CLOSE = `\n${FENCE}`;
const LANGUAGE = /^[\w+#-]{0,16}$/u;
/** A cut line leaves room to reopen and close a code block around it. */
const WIDTH = MAX_MESSAGE - 32;

/** Counts code points, so an umlaut or an emoji is one character, as Discord counts them. */
export function charLength(text: string): number {
  return [...text].length;
}

/** Cuts a line after its last space that fits, or anywhere if there is none. */
function cut(line: string): string[] {
  const parts: string[] = [];
  let rest = [...line];
  while (rest.length > WIDTH) {
    const space = rest.lastIndexOf(" ", WIDTH - 1);
    const at = space > 0 ? space + 1 : WIDTH;
    parts.push(rest.slice(0, at).join(""));
    rest = rest.slice(at);
  }
  parts.push(rest.join(""));
  return parts;
}

/** The language of the code block that is open after the line, or null outside one. */
function afterLine(open: string | null, line: string): string | null {
  let language = open;
  const parts = line.split(FENCE);
  for (let i = 1; i < parts.length; i++) {
    const rest = i === parts.length - 1 ? (parts[i] ?? "") : null;
    language = language === null ? (rest !== null && LANGUAGE.test(rest) ? rest : "") : null;
  }
  return language;
}

/** Splits a reply between lines into messages Discord accepts; a code block cut in two is closed and reopened. */
export function splitMessage(text: string): string[] {
  if (charLength(text) <= MAX_MESSAGE) return [text];
  const messages: string[] = [];
  let lines: string[] = [];
  let size = -1;
  let fresh = true;
  let open: string | null = null;
  for (const line of text.split("\n").flatMap(cut)) {
    const after = afterLine(open, line);
    if (!fresh && size + 1 + charLength(line) + (after === null ? 0 : CLOSE.length) > MAX_MESSAGE) {
      while (lines.at(-1)?.trim() === "") lines.pop();
      messages.push(lines.join("\n") + (open === null ? "" : CLOSE));
      lines = open === null ? [] : [FENCE + open];
      size = lines[0] === undefined ? -1 : charLength(lines[0]);
      fresh = true;
    }
    if (fresh && line.trim() === "") continue;
    lines.push(line);
    size += 1 + charLength(line);
    fresh = false;
    open = after;
  }
  if (!fresh) messages.push(lines.join("\n"));
  return messages;
}
