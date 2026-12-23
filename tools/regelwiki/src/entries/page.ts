import { readFields, readLabels } from "../parse.ts";

export interface Unparsed {
  field: string;
  value: string;
}

export const ATTRIBUTE = "(MU|KL|IN|CH|FF|GE|KO|KK)";
const NUMBER = /^([+-]?\d{1,3}(?:\.\d{3})+|[+-]?\d+)(?![\dW]|,\d| x |\+\(?LA)/i;

export type GamePage = ReturnType<typeof gamePage>;

export function gamePage(url: string, name: string, parents: string[], html: string) {
  const grid = readFields(html);
  const fields = grid.size > 0 ? grid : readLabels(html);
  const unparsed: Unparsed[] = [];
  const parse = <T>(label: string, parser: (value: string) => T | null): T | null => {
    const value = fields.get(label) ?? "";
    const result = parser(value);
    if (result === null) unparsed.push({ field: label, value });
    return result;
  };
  const parseNumber = (field: string, value: string): number | null => {
    const [, number] = NUMBER.exec(value) ?? [];
    if (number === undefined && /^[+-]?\d/.test(value)) unparsed.push({ field, value });
    return number === undefined ? null : Number(number.replaceAll(".", ""));
  };
  return {
    url,
    name,
    parents,
    html,
    grid,
    fields,
    unparsed,
    text: (label: string) => fields.get(label) ?? null,
    findLabel: (...prefixes: string[]) =>
      [...fields.keys()].find((key) => prefixes.some((prefix) => key.startsWith(prefix))) ?? prefixes[0] ?? "",
    sections: (...labels: string[]) =>
      labels
        .filter((label) => fields.get(label))
        .map((label) => `**${label}:** ${fields.get(label)}`)
        .join("\n\n") || null,
    parse,
    parseOptional: <T>(label: string, parser: (value: string) => T | null) =>
      fields.has(label) ? parse(label, parser) : null,
    parseNumber,
    parseSingleNumber: (field: string, value: string) => {
      if (!/^\d+\/\d/.test(value)) return parseNumber(field, value);
      unparsed.push({ field, value });
      return null;
    },
  };
}

export const toNumber = (value: string | undefined) => (value === undefined ? null : Number(value));

export function list(value: string | undefined): string[] {
  return (value ?? "")
    .replace(/\n/g, ", ")
    .split(/,(?![^(]*\))/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}
