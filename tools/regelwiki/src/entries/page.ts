import { readBlocks, readGrid, readLabels, readText } from "../parse.ts";

export interface Unparsed {
  field: string;
  value: string;
}

export const ATTRIBUTE = "(MU|KL|IN|CH|FF|GE|KO|KK)";
const NUMBER = /^(?:\+\/- ?)?([+-]?\d{1,6}(?:\.\d{3})*)(?![\dW]|,\d| x |\+\(?LA)/i;
const ABENTEUERPUNKTE = /[+-]?\d+(?= (?:Abenteuerpunk|AP\b)|$)/g;
const SEVERAL_NUMBERS = /^[+–-]?\d+\/[+–-]?\d/;

export type GamePage = ReturnType<typeof gamePage>;

export function gamePage(url: string, name: string, parents: string[], html: string) {
  const markdown = readBlocks(html);
  const grid = readGrid(html);
  const fields = grid.size > 0 ? grid : readLabels(markdown);
  const unparsed: Unparsed[] = [];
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
    markdown,
    flatMarkdown: readText(html),
    fields,
    unparsed,
    text: (label: string) => fields.get(label) ?? null,
    textStarting: (...prefixes: string[]) =>
      [...fields].find(([label]) => prefixes.some((prefix) => label.startsWith(prefix)))?.[1] ?? null,
    sections: (...labels: string[]) =>
      joined(...labels.map((label) => fields.has(label) && `**${label}:** ${fields.get(label)}`)),
    parse: <T>(label: string, parser: (value: string) => T | null): T | null => {
      const value = fields.get(label);
      const result = value === undefined ? null : parser(value);
      if (value !== undefined && result === null) unparsed.push({ field: label, value });
      return result;
    },
    numberFrom,
    singleNumberFrom: (field: string, value = fields.get(field) ?? null) => {
      if (value === null || !SEVERAL_NUMBERS.test(value)) return numberFrom(field, value);
      unparsed.push({ field, value });
      return null;
    },
  };
}

/** The values of labels that differ from their column only in case. */
export const columns = <Label extends string, T>(read: (label: Label) => T, ...labels: Label[]) =>
  Object.fromEntries(labels.map((label) => [label.toLowerCase(), read(label)])) as Record<Lowercase<Label>, T>;

export const joined = (...texts: (string | false | null)[]) => texts.filter(Boolean).join("\n\n") || null;

/** The description of an entry stands below its title or below its alternative names. */
export function namenUndBeschreibung({ name, text, textStarting }: GamePage) {
  const [namen = null, ...rest] = textStarting("Alternative Name", "Alternativer Name", "Alternativname")?.split("\n\n") ?? [];
  return {
    alternativeNamen: namen,
    beschreibung: text("Rezeptbeschreibung") ?? text("Beschreibung") ?? text(name) ?? joined(...rest),
  };
}

export const withHyphens = (value: string) => value.replace(/[–−]/g, "-");

export const toNumber = (value: string | undefined) => (value === undefined ? null : Number(value));

export function abenteuerpunkte(apWertText: string | null) {
  const ap = withHyphens(apWertText ?? "");
  const [wert = "", ...weitere] = new Set(ap.replace(/\([^)]*\)/g, "").match(ABENTEUERPUNKTE));
  return { apWert: wert && weitere.length === 0 && ap.startsWith(wert) ? Number(wert) : null, apWertText };
}

export function list(value: string | null | undefined): string[] {
  return (value ?? "")
    .split(/[,\n](?![^(]*\))/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}
