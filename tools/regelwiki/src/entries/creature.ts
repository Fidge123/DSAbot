import { readText } from "../parse.ts";
import type { Angriff, EntryOf, Kunde } from "./entry.ts";
import { type GamePage, toNumber } from "./page.ts";

interface Attack {
  name: string;
  values: Record<string, string>;
}

const WERTE = ["MU", "KL", "IN", "CH", "FF", "GE", "KO", "KK", "LeP", "AsP", "KaP", "INI", "SK", "ZK", "GS"];
const WERTEBLOCK = /(?<!\p{L})LeP.{1,40}AsP.{1,80}INI/su;
const WERTE_ZEILE = new RegExp(`\\*\\*\\s*(?:${WERTE.join("|")}):?\\s*\\*\\*|^\\p{L}+ \\S+ (?:${WERTE.join("|")}) `, "u");
const GS_ZEILE = /(?<!\p{L})GS[ :´|]*(.+)/u;
const RS_BE = /^(\d+)\/(\d+)/;
const ANGRIFF_UMBRUCH = /\n(?=[\p{L} )]{0,25}\*\*(?:PA|TP|RW)\*\*)/gu;
const ANGRIFF_WERT = /^(AT|PA|FK|LZ|TP|SP|RW|AW|RS\/BE)(?!\p{L}):?\s*(.*)$/u;
const ANGRIFF_TRENNER = /(?<=\s)(?<!\([^)]*)(?=(?:AT|PA|FK|LZ|TP|SP|RW|AW|RS\/BE)(?!\p{L}))/gu;
const ANGRIFF_NAME = /^(\p{Lu}[^:]*):\s*(.*)$/u;
const ANGRIFF_NAME_OHNE_DOPPELPUNKT = /^\p{Lu}[^:\d]*$/u;
const KUNDE = /^([^:]*(?:kunde|Fischen & Angeln|Götter & Kulte)[^:]*?):?\s*((?:[^\p{L}\d]*QS.*)?)$/u;
const KUNDE_FORTSETZUNG = /^(?![^.:]+:)[\p{L}\d]/u;
const KUNDE_QS = /^[^\p{L}\d]*QS ?([1-6])\+?:?\s*(.+)$/u;

const statPattern = (name: string) =>
  new RegExp(`(?<!\\p{L})${name}(?::?[ ´]+|:?(?=\\d))((?:[–−-] (?=\\d))?\\S+(?: x \\S+)?)`, "u");

function attackTokens(line: string): string[] {
  return line
    .replaceAll("** **(", " (")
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
  for (const [i, part] of tokens.entries()) {
    const isName = ANGRIFF_NAME_OHNE_DOPPELPUNKT.test(part) && /^(AT|FK) \d/.test(tokens[i + 1] ?? "");
    const token = isName ? `${part}:` : part;
    const named = ANGRIFF_WERT.test(token) ? null : ANGRIFF_NAME.exec(token);
    const pair = ANGRIFF_WERT.exec(named ? (named[2] ?? "") : token);
    if (named && (named[2] === "" || pair)) {
      name = named[1]?.trim() ?? null;
      values = null;
    } else if (!pair) {
      if (values) values[last] = `${values[last]} ${token}`.trim();
      else name = null;
      continue;
    }
    if (!pair) continue;
    const [, key = "", value = ""] = pair;
    if (key === "RS/BE") name = values = null;
    if (!values && name && (key === "AT" || key === "FK")) {
      values = {};
      found.push({ name, values });
    }
    if (!values || values[key]) continue;
    values[key] = value.replace(/[–−]/g, "-").trim();
    last = key;
  }
  return found;
}

function firstVariant(attacks: Attack[]): Attack[] {
  const names = attacks.map(({ name }) => name.replace("\\*", ""));
  const repeated = names.findIndex((name, i) => names.indexOf(name) < i);
  return repeated < 0 ? attacks : attacks.slice(0, repeated);
}

function angriffe(markdown: string, parseNumber: GamePage["parseNumber"]): Angriff[] {
  const attacks = markdown.replace(ANGRIFF_UMBRUCH, " ").split("\n").flatMap(attacksInLine);
  return firstVariant(attacks).map(({ name, values }) => {
    const { TP, SP } = values;
    const parse = (key: string) => parseNumber(`${name}: ${key}`, values[key] ?? "");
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
  let talent: string | null = null;
  for (const line of markdown.split("\n")) {
    const plain = line.replaceAll("**", "");
    const named = KUNDE.exec(plain.replaceAll("_", ""));
    const [, qs, text] = KUNDE_QS.exec(named ? (named[2] ?? "") : plain) ?? [];
    const last = result.at(-1);
    if (named) talent = named[1]?.trim() ?? null;
    else if (!qs && talent && last && KUNDE_FORTSETZUNG.test(plain.trim())) last.text += `\n${plain.trim()}`;
    else if (!qs) talent = null;
    if (talent && qs && text) result.push({ talent, qs: Number(qs), text: text.trim() });
  }
  return result;
}

const statLines = (markdown: string) =>
  markdown
    .split("\n")
    .filter((line) => WERTE_ZEILE.test(line.replaceAll("\\*", "")))
    .join("\n") || null;

export function readKreatur(page: GamePage): EntryOf<"kreatur"> | null {
  const { url, name, parents, html, unparsed, text, findLabel, sections, parseNumber } = page;
  const markdown = readText(html);
  const plain = markdown.replaceAll("\\*", "").replaceAll("**", "");
  if (!WERTEBLOCK.test(plain)) return null;
  const stat = (name: string) => statPattern(name).exec(plain)?.[1]?.replace(/[–−]/g, "-").replace("- ", "-") ?? "";
  const rsBe = stat("RS/BE");
  const [, rs, be] = RS_BE.exec(rsBe) ?? [];
  if (!rs && /^\d/.test(rsBe)) unparsed.push({ field: "RS/BE", value: rsBe });
  return {
    table: "kreatur",
    values: {
      url,
      name,
      kategorie: parents[1] ?? null,
      groesse: text("Größe"),
      gewicht: text("Gewicht"),
      werte: statLines(markdown),
      ...Object.fromEntries(WERTE.map((name) => [name.toLowerCase(), parseNumber(name, stat(name))])),
      gsText: GS_ZEILE.exec(plain)?.[1]?.trim() ?? null,
      vw: parseNumber("VW", stat("(?:VW|AW)")),
      rs: rsBe === "" ? parseNumber("RS", stat("RS")) : toNumber(rs),
      be: toNumber(be),
      aktionen: parseNumber("Aktionen", stat("Aktionen")),
      vorteileNachteile:
        text("Vorteile/Nachteile") ?? text("Vorteil/Nachteil") ?? sections("Vorteile", "Vorteil", "Nachteile", "Nachteil"),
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
    },
    angriffe: angriffe(markdown, parseNumber),
    kunde: kunde(markdown),
  };
}
