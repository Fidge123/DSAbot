import { readText } from "../parse.ts";
import type { Angriff, EntryOf, Kunde } from "./entry.ts";
import { type GamePage, joined, namenUndBeschreibung, toNumber } from "./page.ts";

interface Attack {
  name: string;
  values: Record<string, string>;
}

const WERTE = ["MU", "KL", "IN", "CH", "FF", "GE", "KO", "KK", "LeP", "AsP", "KaP", "INI", "SK", "ZK", "GS"] as const;
const WERTEBLOCK = /LeP.+INI/s;
const WERTE_ZEILE = new RegExp(
  `\\*\\*(?:(?:${WERTE.join("|")}):?|(?:RS/BE|Aktionen)[^*]*)\\*\\*|^\\p{L}+ \\S+ (?:${WERTE.join("|")}) `,
  "u",
);
const GS_ZEILE = /(?<!\p{L})GS[ :´]*(.+)/u;
const RS_BE = /^(\d+)\/(\d+)/;
const ANGRIFF_UMBRUCH = /\n(?=[\p{L} )]{0,25}\*\*(?:PA|TP|RW)\*\*)/gu;
const ANGRIFF_WERT = /^(AT|PA|FK|LZ|TP|SP|RW|RS\/BE)(?!\p{L}):?\s*(.*)$/u;
const ANGRIFF_TRENNER = /(?<!\p{L}|\([^)]*)(?=(?:AT|PA|FK|LZ|TP|SP|RW|RS\/BE)(?!\p{L}))/gu;
const ANGRIFF_NAME = /^(\p{Lu}[^:]*?)\s*:?$/u;
const KUNDE = /^([^:]*(?:kunde|Fischen & Angeln|Götter & Kulte)[^:]*?):?\s*(\W*QS.*)?$/u;
const KUNDE_FORTSETZUNG = /^(?![^:]+:)[\p{L}\d]/u;
const KUNDE_QS = /^\W*QS ?([1-6])\+?:?\s*(.+)$/u;

const statPattern = (name: string) => new RegExp(`(?<!\\p{L})${name}(?:[: ´]+|(?=\\d))((?:[–−-] )?\\S+(?: x \\S+)?)`, "u");

function attackTokens(line: string): string[] {
  return line
    .replaceAll("** **(", " (")
    .replaceAll("** und **", " und ")
    .replace(/(?<=\p{L})\*\*(?=\p{L})|\[(?=[\s*])/gu, "")
    .split(/(?<!\\)\*\*/)
    .map((part, i) => (i % 2 ? `§${part}` : part))
    .join("")
    .replace(ANGRIFF_TRENNER, "§")
    .split("§")
    .map((token) => token.trim())
    .filter(Boolean);
}

function attacksInLine(line: string): Attack[] {
  const found: Attack[] = [];
  const tokens = attackTokens(line);
  let name: string | null = null;
  let values: Record<string, string> | null = null;
  let last = "";
  for (const [i, token] of tokens.entries()) {
    const [, key, value = ""] = ANGRIFF_WERT.exec(token) ?? [];
    if (!key) {
      const [, named] = ANGRIFF_NAME.exec(token) ?? [];
      if (named && (token.endsWith(":") || /^(AT|FK) \d/.test(tokens[i + 1] ?? ""))) {
        name = named;
        values = null;
      } else if (values) values[last] = `${values[last]} ${token}`.trim();
      continue;
    }
    if (key === "RS/BE") break;
    if (!values && name && (key === "AT" || key === "FK")) {
      values = {};
      found.push({ name, values });
    }
    if (!values || values[key]) continue;
    values[key] = value.replace(/[–−]/g, "-");
    last = key;
  }
  return found;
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
    const parse = (key: string) => numberFrom(`${name}: ${key}`, values[key] ?? "");
    return {
      name,
      at: parse("AT"),
      pa: parse("PA"),
      fk: parse("FK"),
      lz: parse("LZ"),
      tp: SP === undefined ? (TP ?? null) : `${TP ?? SP} SP ${TP ? SP : ""}`.trim(),
      rw: values.RW ?? null,
      text: `${name}: ${Object.entries(values)
        .map(([key, value]) => `${key} ${value}`)
        .join(" ")}`,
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
    .map((line) => line.replace(/^.*\*\*RW\*\*.*(?=\*\*RS\/BE)/, ""))
    .join("\n") || null;

export function readKreatur(page: GamePage): EntryOf<"kreatur"> | null {
  const { url, name, parents, html, unparsed, text, findLabel, sections, numberFrom } = page;
  // The wiki spreads the stats over lines and labels too unevenly for `fields`.
  const markdown = readText(html);
  const plain = markdown.replaceAll("\\*", "").replaceAll("**", "");
  if (!WERTEBLOCK.test(plain)) return null;
  const stat = (name: string) => statPattern(name).exec(plain)?.[1]?.replace(/[–−]/g, "-").replace("- ", "-") ?? "";
  const werte = Object.fromEntries(WERTE.map((name) => [name.toLowerCase(), numberFrom(name, stat(name))])) as Record<
    Lowercase<(typeof WERTE)[number]>,
    number | null
  >;
  const rsBe = stat("RS/BE");
  const [, rs, be] = RS_BE.exec(rsBe) ?? [];
  if (!rs && /\d/.test(rsBe)) unparsed.push({ field: "RS/BE", value: rsBe });
  return {
    table: "kreatur",
    values: {
      url,
      name,
      kategorie: parents[1] ?? null,
      alternativeNamen: namenUndBeschreibung(page).alternativeNamen,
      groesse: text("Größe"),
      gewicht: text("Gewicht"),
      werte: statLines(markdown),
      ...werte,
      gsText: GS_ZEILE.exec(plain)?.[1]?.trim() ?? null,
      vw: numberFrom("VW", stat("(?:VW|AW)")),
      rs: rsBe === "" ? numberFrom("RS", stat("RS")) : toNumber(rs),
      be: toNumber(be),
      aktionen: numberFrom("Aktionen", stat("Aktionen")),
      vorteileNachteile: joined(
        text("Vorteile/Nachteile") ?? text("Vorteil/Nachteil"),
        sections("Vorteile", "Vorteil", "Nachteile", "Zusätzliche Vorteile"),
      ),
      sonderfertigkeiten: text("Sonderfertigkeiten"),
      talente: text("Talente"),
      zauberLiturgien: sections(findLabel("Zauber"), "Liturgien"),
      anzahl: text("Anzahl"),
      groessenkategorie: text("Größenkategorie"),
      typus: text("Typus"),
      beute: text("Beute"),
      kampfverhalten: text("Kampfverhalten"),
      flucht: text("Flucht"),
      schmerz: text(findLabel("Schmerz"))?.split("\n\n")[0] ?? null,
      sonderregeln: text("Sonderregeln") ?? text("Sonderregel"),
      anmerkung: text(findLabel("Anmerkung")),
    },
    angriffe: angriffe(markdown, numberFrom),
    kunde: kunde(markdown),
  };
}
