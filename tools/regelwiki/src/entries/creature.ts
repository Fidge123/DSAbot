import type { Angriff, EntryOf, Kunde } from "./entry.ts";
import { columns, type GamePage, joined, namenUndBeschreibung, toNumber, withHyphens } from "./page.ts";

interface Attack {
  name: string;
  values: Record<string, string>;
}

const WERTE = ["MU", "KL", "IN", "CH", "FF", "GE", "KO", "KK", "LeP", "AsP", "KaP", "INI", "SK", "ZK", "GS"] as const;
const WERTEBLOCK = /LeP.+INI/s;
const WERTE_ZEILE = new RegExp(
  `\\*\\*(?:${WERTE.join("|")}|RS/BE|Aktionen|Geistige Eigenschaften)|^\\p{L}+ \\S+ (?:${WERTE.join("|")}) `,
  "u",
);
const GS_ZEILE = /(?<!\p{L})GS[ :´]*(.+)/u;
const RS_BE = /^(\d+)(?:\/(\d+)|$)/;
const ANGRIFF_UMBRUCH = /\n(?=[\p{L} )]{0,25}\*\*(?:PA|TP|RW)\*\*)/gu;
const ANGRIFF_WERT = /^(AT|PA|FK|LZ|TP|SP(?= ?\d)|RW)(?!\p{L}):?\s*(.*)$/u;
const ANGRIFF_TRENNER = /(?<!\p{L}|\([^)]*)(?=(?:AT|PA|FK|LZ|TP|SP(?= ?\d)|RW)(?!\p{L}))/gu;
const ANGRIFF_NAME = /^(\p{Lu}[^:]*?)\s*:?$/u;
const KUNDE = /^([^:]*(?:kunde|Fischen & Angeln|Götter & Kulte)[^:]*?):?\s*(\W*QS.*)?$/u;
const KUNDE_FORTSETZUNG = /^(?![^:]+:)[\p{L}\d]/u;
const KUNDE_QS = /^\W*QS ?([1-6])\+?:?\s*(.+)$/u;

const statPattern = (name: string) => new RegExp(`(?<!\\p{L})${name}(?:[: ´]+|(?=\\d))((?:[–−-] )?\\S+(?: x \\S+)?)`, "u");

/** Every bold text and every key such as AT starts a token. */
function attackTokens(line: string): string[] {
  return line
    .replaceAll("** **(", " (")
    .replaceAll("** und **", " und ")
    .replace(/(?<=\p{L})\*\*(?=\p{L})|\[(?=[\s*])/gu, "")
    .replace(/(?<!\\)\*\*(.*?)(?:(?<!\\)\*\*|$)/g, "\n$1")
    .replace(ANGRIFF_TRENNER, "\n")
    .split("\n")
    .map((token) => token.trim())
    .filter(Boolean);
}

function attacksInLine(line: string): Attack[] {
  const found: Attack[] = [];
  const tokens = attackTokens(line);
  for (const [i, token] of tokens.entries()) {
    const [, key, value = ""] = ANGRIFF_WERT.exec(token) ?? [];
    const [, name] = ANGRIFF_NAME.exec(token) ?? [];
    const values = found.at(-1)?.values ?? {};
    const last = Object.keys(values).at(-1);
    if (key) {
      if (!values[key] && (last || key === "AT" || key === "FK")) values[key] = withHyphens(value);
    } else if (name && (token.endsWith(":") || /^(AT|FK) \d/.test(tokens[i + 1] ?? ""))) found.push({ name, values: {} });
    else if (last) values[last] = `${values[last]} ${token}`.trim();
  }
  return found.filter(({ values }) => Object.keys(values).length > 0);
}

function firstVariant(attacks: Attack[]): Attack[] {
  const names = attacks.map(({ name }) => name.replace("\\*", ""));
  const repeated = names.findIndex((name, i) => names.indexOf(name) < i);
  return repeated < 0 ? attacks : attacks.slice(0, repeated);
}

function angriffe(markdown: string, numberFrom: GamePage["numberFrom"]): Angriff[] {
  const attacks = markdown.replace(ANGRIFF_UMBRUCH, " ").split("\n").flatMap(attacksInLine);
  return firstVariant(attacks).map(({ name, values }) => {
    const { TP, SP } = values;
    const parse = (key: string) => numberFrom(`${name}: ${key}`, values[key]);
    return {
      name,
      at: parse("AT"),
      pa: parse("PA"),
      fk: parse("FK"),
      lz: parse("LZ"),
      tp: TP ?? (SP ? `${SP} SP` : null),
      rw: values.RW ?? null,
      text: `${name}: ${Object.entries(values).flat().join(" ")}`,
    };
  });
}

function kunde(markdown: string): Kunde[] {
  const result: Kunde[] = [];
  let talent: string | undefined;
  for (const line of markdown.replaceAll("**", "").split("\n")) {
    const [, named, sameLine = ""] = KUNDE.exec(line.replaceAll("_", "")) ?? [];
    if (named) talent = named.trim();
    const [, qs, text = ""] = KUNDE_QS.exec(named ? sameLine : line) ?? [];
    const last = result.at(-1);
    if (talent && qs) result.push({ talent, qs: Number(qs), text });
    else if (talent && last && !named && KUNDE_FORTSETZUNG.test(line)) last.text += `\n${line}`;
    else if (!named) talent = undefined;
  }
  return result;
}

const statLines = (markdown: string) =>
  markdown
    .split("\n")
    .filter((line) => WERTE_ZEILE.test(line))
    .join("\n") || null;

export function readKreatur(page: GamePage): EntryOf<"kreatur"> | null {
  const { parents, unparsed, text, textStarting, sections, numberFrom } = page;
  // The wiki spreads the stats over lines and labels too unevenly for `fields`.
  const lines = page.flatMarkdown.replace(/ (?=\**RS\/BE)/g, "\n");
  const plain = lines.replaceAll("\\*", "").replaceAll("**", "");
  if (!WERTEBLOCK.test(plain)) return null;
  const stat = (name: string) => withHyphens(statPattern(name).exec(plain)?.[1] ?? "").replace("- ", "-");
  const werte = columns((name) => numberFrom(name, stat(name)), ...WERTE);
  const rsBe = stat("RS/BE") || stat("RS");
  const [, rs, be] = RS_BE.exec(rsBe) ?? [];
  if (!rs && /\d/.test(rsBe)) unparsed.push({ field: "RS/BE", value: rsBe });
  return {
    table: "kreatur",
    values: {
      kategorie: parents[1] ?? null,
      alternativeNamen: namenUndBeschreibung(page).alternativeNamen,
      groesse: text("Größe"),
      ...columns(text, "Gewicht", "Sonderfertigkeiten", "Talente", "Anzahl", "Typus", "Beute", "Kampfverhalten", "Flucht"),
      werte: statLines(lines),
      ...werte,
      gsText: GS_ZEILE.exec(plain)?.[1]?.trim() ?? null,
      vw: numberFrom("VW", stat("(?:VW|AW)")),
      rs: toNumber(rs),
      be: toNumber(be),
      aktionen: numberFrom("Aktionen", stat("Aktionen")),
      vorteileNachteile: joined(
        text("Vorteile/Nachteile") ?? text("Vorteil/Nachteil"),
        sections("Vorteile", "Vorteil", "Nachteile", "Zusätzliche Vorteile"),
      ),
      zauberLiturgien: sections(
        "Zauber",
        "Zauber & Geisterkräfte",
        "Zauber/Liturgien",
        "Zauber/Magische Handlungen",
        "Liturgien",
      ),
      groessenkategorie: text("Größenkategorie"),
      schmerz: textStarting("Schmerz")?.split("\n\n")[0] ?? null,
      sonderregeln: text("Sonderregeln") ?? text("Sonderregel"),
      anmerkung: joined(textStarting("Anmerkung"), sections("Erfahren", "Kompetent", "Meisterlich", "Brillant")),
    },
    angriffe: angriffe(lines, numberFrom),
    kunde: kunde(lines),
  };
}
