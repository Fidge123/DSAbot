import { readGrid, readLabels } from "../parse.ts";

export interface Unparsed {
  field: string;
  value: string;
}

export const ATTRIBUTE = "(MU|KL|IN|CH|FF|GE|KO|KK)";
const NUMBER = /^([+-]?\d{1,6}(?:\.\d{3})*)(?![\dW]|,\d| x |\+\(?LA)/i;

export type GamePage = ReturnType<typeof gamePage>;

export function gamePage(url: string, name: string, parents: string[], html: string) {
  const grid = readGrid(html);
  const fields = grid.size > 0 ? grid : readLabels(html);
  const unparsed: Unparsed[] = [];
  const parse = <T>(label: string, parser: (value: string) => T | null): T | null => {
    const value = fields.get(label) ?? "";
    const result = parser(value);
    if (result === null) unparsed.push({ field: label, value });
    return result;
  };
  const numberFrom = (field: string, text: string | null | undefined): number | null => {
    const value = withHyphens(text ?? "");
    const [, number] = NUMBER.exec(value) ?? [];
    if (number === undefined && /\d/.test(value)) unparsed.push({ field, value });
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
      joined(...labels.map((label) => fields.has(label) && `**${label}:** ${fields.get(label)}`)),
    parse,
    parseOptional: <T>(label: string, parser: (value: string) => T | null) =>
      fields.has(label) ? parse(label, parser) : null,
    numberFrom,
    singleNumberFrom: (field: string, value: string | null) => {
      if (value === null || !/^\d+\/\d/.test(value)) return numberFrom(field, value);
      unparsed.push({ field, value });
      return null;
    },
  };
}

export const joined = (...texts: (string | false | null)[]) => texts.filter(Boolean).join("\n\n") || null;

/** The description of an entry stands below its title or below its alternative names. */
export function namenUndBeschreibung({ name, text, findLabel }: GamePage) {
  const [namen = null, ...rest] =
    text(findLabel("Alternative Name", "Alternativer Name", "Alternativname"))?.split("\n\n") ?? [];
  return { alternativeNamen: namen, beschreibung: text(name) ?? joined(...rest) };
}

export const withHyphens = (value: string) => value.replace(/[–−]/g, "-");

export const toNumber = (value: string | undefined) => (value === undefined ? null : Number(value));

export function list(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(/[,\n](?![^(]*\))/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}
