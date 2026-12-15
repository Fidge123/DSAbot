import { charLength } from "@dsabot/rules";

export const MAX_MESSAGE = 2000;
const FENCE = "```";

export function pieces(text: string, size = MAX_MESSAGE): string[] {
  const chars = [...text];
  return Array.from({ length: Math.ceil(chars.length / size) }, (_, i) => chars.slice(i * size, (i + 1) * size).join(""));
}

export function codeBlocks(mention: string, table: string): string[] {
  const width = MAX_MESSAGE - charLength(mention) - 1 - 2 * FENCE.length;
  const messages: string[] = [];
  const render = (lines: string[]) => `${messages.length === 0 ? `${mention}\n` : ""}${FENCE}${lines.join("\n")}${FENCE}`;
  let lines: string[] = [];
  for (const line of table.split("\n").flatMap((line) => (line === "" ? [line] : pieces(line, width)))) {
    if (lines.length > 0 && charLength(render([...lines, line])) > MAX_MESSAGE) {
      messages.push(render(lines));
      lines = [];
    }
    if (lines.length > 0 || line !== "" || messages.length === 0) lines.push(line);
  }
  messages.push(render(lines));
  return messages;
}
