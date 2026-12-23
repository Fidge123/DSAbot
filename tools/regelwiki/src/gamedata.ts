import type { schema } from "@dsabot/db";
import { readBlocks, readFields, readLabels, readText } from "./parse.ts";

type Eigenschaft = (typeof schema.eigenschaft.enumValues)[number];
type Steigerungsfaktor = (typeof schema.steigerungsfaktor.enumValues)[number];

export interface Unparsed {
  field: string;
  value: string;
}

export interface Erweiterung {
  name: string;
  fw: number;
  ap: number;
  text: string;
}

export type Angriff = Omit<typeof schema.kreaturangriff.$inferInsert, "kreaturId" | "nr">;
export type Kunde = Omit<typeof schema.kreaturkunde.$inferInsert, "kreaturId" | "nr">;
export type Wurfergebnis = Omit<typeof schema.wurfergebnis.$inferInsert, "wurftabelleId" | "nr">;

export type Entry =
  | { table: "zauber"; values: typeof schema.zauber.$inferInsert; erweiterungen: Erweiterung[] }
  | { table: "liturgie"; values: typeof schema.liturgie.$inferInsert; erweiterungen: Erweiterung[] }
  | { table: "talent"; values: typeof schema.talent.$inferInsert }
  | { table: "kampftechnik"; values: typeof schema.kampftechnik.$inferInsert }
  | { table: "gift"; values: typeof schema.gift.$inferInsert }
  | { table: "krankheit"; values: typeof schema.krankheit.$inferInsert }
  | { table: "elixier"; values: typeof schema.elixier.$inferInsert }
  | { table: "pflanze"; values: typeof schema.pflanze.$inferInsert }
  | { table: "waffe"; values: typeof schema.waffe.$inferInsert }
  | { table: "sonderfertigkeit"; values: typeof schema.sonderfertigkeit.$inferInsert }
  | { table: "vorteil"; values: typeof schema.vorteil.$inferInsert }
  | { table: "ruestung"; values: typeof schema.ruestung.$inferInsert }
  | { table: "kreatur"; values: typeof schema.kreatur.$inferInsert; angriffe: Angriff[]; kunde: Kunde[] }
  | { table: "wurftabelle"; values: typeof schema.wurftabelle.$inferInsert; ergebnisse: Wurfergebnis[] };

export interface GameData {
  publikationen: Omit<typeof schema.publikation.$inferInsert, "url">[];
  entry: Entry | null;
  unparsed: Unparsed[];
}

const EIGENSCHAFTEN: Record<string, Eigenschaft> = {
  Mut: "MU",
  Klugheit: "KL",
  Intuition: "IN",
  Charisma: "CH",
  Fingerfertigkeit: "FF",
  Gewandtheit: "GE",
  Gewandheit: "GE",
  Konstitution: "KO",
  Körperkraft: "KK",
};
const ATTRIBUTE = "(MU|KL|IN|CH|FF|GE|KO|KK)";
const PROBE = new RegExp(`^${ATTRIBUTE}/${ATTRIBUTE}/${ATTRIBUTE}(.*)$`);
const MODIFIKATOR = /^\((?:modifiziert durch|erschwert um) (SK|ZK)\)$/;
const KOSTEN = /^(\d+)(?: (?:AsP|KaP))?$/i;
const KOSTEN_PRO = /^(\d+) (?:AsP|KaP)(?: \(Aktivierung[^)]*\))?(?:,? \+ ?|, )(\d+)(?: (?:AsP|KaP))? (?:pro|für) ([^,+]+)$/i;
const NUR_PRO = /^(\d+) (?:AsP|KaP) pro ([^,+]+)$/i;
const KOSTEN_PERMANENT = /^(\d+) (?:AsP|KaP),? \(?davon (\d+)(?: (?:AsP|KaP))? permanent\)?$/i;
const ERWEITERUNG = /^- _?(.+?)_? \(FW (\d+), (\d+) AP\):?$/;
const STUFE = /^(\d+)(?: \([\d/]+\))?$/;
const SCHWIERIGKEIT = /^(?:\+\/-)?([+-]?\d+)(?![\d/])/;
const SUCHSCHWIERIGKEIT = /Suchschwierigkeit:_? (\S+)/;
const ANWENDUNGEN = /^\d+(?:\/\d+){5}$/;
const AP_WERT = /^(\d+) AP\b/;
const QUALITAETSSTUFE = /^(?:- )?(?:QS )?([1-6])[.:] ?(.*)$/;
const WERTE = ["MU", "KL", "IN", "CH", "FF", "GE", "KO", "KK", "LeP", "AsP", "KaP", "INI", "SK", "ZK", "GS"];
const WERTEBLOCK = /(?<!\p{L})LeP.{1,40}AsP.{1,80}INI/su;
const WERT = /^([+-]?\d{1,3}(?:\.\d{3})+|[+-]?\d+)(?![\dW]|,\d| x |\+\(?LA)/i;
const RS_BE = /^(\d+)\/(\d+)/;
const ANGRIFF_UMBRUCH = /\n(?=[\p{L} )]{0,25}\*\*(?:PA|TP|RW)\*\*)/gu;
const ANGRIFF_WERT = /^(AT|PA|FK|LZ|TP|SP|RW|AW|RS\/BE)(?!\p{L}):?\s*(.*)$/u;
const ANGRIFF_TRENNER = /(?<=\s)(?<!\([^)]*)(?=(?:AT|PA|FK|LZ|TP|SP|RW|AW|RS\/BE)(?!\p{L}))/gu;
const ANGRIFF_NAME = /^(\p{Lu}[^:]*):\s*(.*)$/u;
const ANGRIFF_NAME_OHNE_DOPPELPUNKT = /^\p{Lu}[^:\d]*$/u;
const KUNDE = /^([^:]*(?:kunde|Fischen & Angeln|Götter & Kulte)[^:]*?):?\s*((?:[^\p{L}\d]*QS.*)?)$/u;
const KUNDE_FORTSETZUNG = /^(?![^.:]+:)[\p{L}\d]/u;
const KUNDE_QS = /^[^\p{L}\d]*QS ?([1-6])\+?:?\s*(.+)$/u;
const WURF_TABELLE = /^\**Ergebnis \(2W6\)/i;
const WURF_KATEGORIE = /^\*\*(.+?) \(1W20\)\*\*$/;
const WURF_ERGEBNIS = /^(?<von>\d+)(?: (?<name>[^:]+))?: (?<text>.+)$/;
const WURF_BEREICH = /^(?<von>\d+)-(?<bis>\d+)\):? ?(?<text>.+)$/;
const STAT = /^([^:|]+): (.+)$/;
const ABENTEUERPUNKTE = /^([+-]?\d+)(?: (?:Abenteuerpunk|AP\b)|$)/;
const AP_ZEILE = /^\*\*([^*]*\bAP)\*\* ·/gm;
const SONDERFERTIGKEIT_ART: Record<string, typeof schema.sonderfertigkeit.$inferInsert.art> = {
  "Profane Sonderfertigkeiten": "profan",
  "Magische Sonderfertigkeiten": "magisch",
  "Karmale Sonderfertigkeiten": "karmal",
  "Tierische Sonderfertigkeiten": "tierisch",
};
const LEIT_SCHWELLE = new RegExp(`^(${ATTRIBUTE}(?:/${ATTRIBUTE})?) (\\d+)$`);
const PUBLIKATION = /^(.+?)(?: \((\d+)\. (?:überarb\. )?Aufl(?:age|\.)\))?,? Seiten? (.+)$/;

const WERTE_ZEILE = new RegExp(`\\*\\*\\s*(?:${WERTE.join("|")}):?\\s*\\*\\*|^\\p{L}+ \\S+ (?:${WERTE.join("|")}) `, "u");
const GS_ZEILE = /(?<!\p{L})GS[ :´|]*(.+)/u;
const wertPattern = (name: string) =>
  new RegExp(`(?<!\\p{L})${name}(?::?[ ´]+|:?(?=\\d))((?:[–−-] (?=\\d))?\\S+(?: x \\S+)?)`, "u");

function list(value: string | undefined): string[] {
  return (value ?? "")
    .replace(/\n/g, ", ")
    .split(/,(?![^(]*\))/)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

function erweiterungen(value: string | undefined): Erweiterung[] {
  const result: Erweiterung[] = [];
  for (const section of (value ?? "").split("\n\n")) {
    const [first = "", ...rest] = section.split("\n");
    const [, name, fw, ap] = ERWEITERUNG.exec(first) ?? [];
    const last = result.at(-1);
    if (name && fw && ap) result.push({ name, fw: Number(fw), ap: Number(ap), text: rest.join("\n") });
    else if (last) last.text = [last.text, section].filter(Boolean).join("\n\n");
  }
  return result;
}

function zahl(field: string, value: string, unparsed: Unparsed[]): number | null {
  const [, number] = WERT.exec(value) ?? [];
  if (number === undefined && /^[+-]?\d/.test(value)) unparsed.push({ field, value });
  return number === undefined ? null : Number(number.replaceAll(".", ""));
}

function angriffe(markdown: string, unparsed: Unparsed[]): Angriff[] {
  const found: { name: string; values: Record<string, string> }[] = [];
  for (const line of markdown.replace(ANGRIFF_UMBRUCH, " ").split("\n")) {
    const tokens = line
      .replaceAll("** **(", " (")
      .replace(/(?<=\p{L})\*\*(?=\p{L})|\[(?=[\s*])/gu, "")
      .split(/(?<!\\)\*\*/)
      .map((part, i) => (i % 2 ? `§${part}` : part))
      .join("")
      .replace(ANGRIFF_TRENNER, "§")
      .split("§")
      .map((token) => token.trim())
      .filter(Boolean);
    let name: string | null = null;
    let current: Record<string, string> | null = null;
    let last = "";
    for (const [i, part] of tokens.entries()) {
      const isName = ANGRIFF_NAME_OHNE_DOPPELPUNKT.test(part) && /^(AT|FK) \d/.test(tokens[i + 1] ?? "");
      const token = isName ? `${part}:` : part;
      const named = ANGRIFF_WERT.test(token) ? null : ANGRIFF_NAME.exec(token);
      const pair = ANGRIFF_WERT.exec(named ? (named[2] ?? "") : token);
      if (named && (named[2] === "" || pair)) {
        name = named[1]?.trim() ?? null;
        current = null;
      } else if (!pair) {
        if (current) current[last] = `${current[last]} ${token}`.trim();
        else name = null;
        continue;
      }
      if (!pair) continue;
      const [, key = "", value = ""] = pair;
      if (key === "RS/BE") name = current = null;
      if (!current && name && (key === "AT" || key === "FK")) {
        current = {};
        found.push({ name, values: current });
      }
      if (!current || current[key]) continue;
      current[key] = value.replace(/[–−]/g, "-").trim();
      last = key;
    }
  }
  const names = found.map(({ name }) => name.replace("\\*", ""));
  const variant = names.findIndex((name, i) => names.indexOf(name) < i);
  return found.slice(0, variant < 0 ? undefined : variant).map(({ name, values }) => {
    const { TP, SP } = values;
    const wert = (key: string) => zahl(`${name}: ${key}`, values[key] ?? "", unparsed);
    return {
      name,
      at: wert("AT"),
      pa: wert("PA"),
      fk: wert("FK"),
      lz: wert("LZ"),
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

function wurfergebnisse(markdown: string): Wurfergebnis[] {
  const result: Wurfergebnis[] = [];
  let kategorie: string | null | undefined;
  let last: Wurfergebnis | undefined;
  for (const line of markdown.split("\n").map((line) => line.trim())) {
    const header = WURF_KATEGORIE.exec(line);
    if (header || WURF_TABELLE.test(line)) {
      kategorie = header?.[1] ?? null;
      last = undefined;
      continue;
    }
    if (kategorie === undefined) continue;
    const row = (kategorie === null ? WURF_ERGEBNIS : WURF_BEREICH).exec(line)?.groups;
    if (row?.von && row.text) {
      const { von, bis = von, name = null, text } = row;
      last = { kategorie, von: Number(von), bis: Number(bis), name, text };
      result.push(last);
    } else if (line === "") last = undefined;
    else if (last) last.text += ` ${line}`;
    else kategorie = undefined;
  }
  return result;
}

function stats(markdown: string): Map<string, string> {
  const result = new Map<string, string>();
  const add = (key: string | undefined, value: string | undefined) => {
    if (key && value && !result.has(key)) result.set(key, value);
  };
  const lines = markdown.split("\n").map((line) => line.replaceAll("**", "").trim());
  lines.forEach((line, i) => {
    const keys = line.split("|").map((cell) => cell.trim());
    if (keys.length > 2) {
      const values = lines[i + 1]?.split("|").map((cell) => cell.trim()) ?? [];
      for (const [j, key] of keys.entries()) add(key, values[j]);
    } else {
      const [, key, value] = STAT.exec(line) ?? [];
      add(key, value);
    }
  });
  return result;
}

function publikationen(text: string | undefined, unparsed: Unparsed[]): GameData["publikationen"] {
  const result: GameData["publikationen"] = [];
  if (text === undefined) return result;
  for (const line of text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")) {
    if (line.endsWith(":")) break;
    const [, buch, auflage, seite] = PUBLIKATION.exec(line) ?? [];
    if (buch && seite) result.push({ buch, auflage: auflage ? Number(auflage) : null, seite });
    else unparsed.push({ field: "Publikation", value: line });
  }
  if (result.length === 0 && !unparsed.some(({ field }) => field === "Publikation")) {
    unparsed.push({ field: "Publikation", value: text.trim() });
  }
  return result;
}

const number = (value: string | undefined) => (value === undefined ? null : Number(value));
const schwierigkeit = (value: string) =>
  number(SCHWIERIGKEIT.exec(firstLine(value).replace(/[–−]/g, "-").replace(/\s/g, ""))?.[1]);
const firstLine = (value: string) => value.split("\n")[0] ?? "";

function qualitaetsstufen(fields: Map<string, string>, label: string): string[] | null {
  const items: string[] = [];
  for (const line of (fields.get(label) ?? "").split("\n").filter((line) => line !== "")) {
    const [, nr, text] = QUALITAETSSTUFE.exec(line) ?? [];
    if (Number(nr) === items.length + 1) items.push(text ?? "");
    else if (items.length > 0) items[items.length - 1] += `\n${line}`;
  }
  if (items.length === 0) {
    for (let nr = 1; nr <= 6; nr++) {
      const item = fields.get(`${nr}`) ?? fields.get(`QS ${nr}`);
      if (item !== undefined) items.push(item);
    }
  }
  return items.length === 6 ? items : null;
}

export function readGameData(url: string, name: string, parents: string[], html: string): GameData {
  const grid = readFields(html);
  const fields = grid.size > 0 ? grid : readLabels(html);
  const unparsed: Unparsed[] = [];
  const findLabel = (...prefixes: string[]) =>
    [...fields.keys()].find((key) => prefixes.some((prefix) => key.startsWith(prefix))) ?? prefixes[0] ?? "";
  const text = (label: string) => fields.get(label) ?? null;
  const sections = (...labels: string[]) =>
    labels
      .filter((label) => fields.get(label))
      .map((label) => `**${label}:** ${fields.get(label)}`)
      .join("\n\n") || null;
  const einzelwert = (field: string, value: string) => {
    if (!/^\d+\/\d/.test(value)) return zahl(field, value, unparsed);
    unparsed.push({ field, value });
    return null;
  };
  const parse = <T>(label: string, parser: (value: string) => T | null): T | null => {
    const value = fields.get(label) ?? "";
    const result = parser(value);
    if (result === null) unparsed.push({ field: label, value });
    return result;
  };

  const probe = () => {
    const [, first, second, third, rest = ""] = PROBE.exec(fields.get("Probe") ?? "") ?? [];
    const modifikator = MODIFIKATOR.exec(rest.trim());
    if (!first || (rest.trim() !== "" && !modifikator)) unparsed.push({ field: "Probe", value: fields.get("Probe") ?? "" });
    return {
      probe: first && second && third ? ([first, second, third] as Eigenschaft[]) : null,
      probeModifikator: modifikator?.[1] ?? null,
      probeText: text("Probe"),
    };
  };
  const kosten = (label: string) => {
    const value = (fields.get(label) ?? "")
      .replace(/\((?:alle )?Kosten (?:sind )?nicht modifizierbar\)/g, "")
      .replace(/(\d+) davon permanent/, "davon $1 permanent")
      .replace(/\*/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const parsed = (base: string | undefined, pro?: string, intervall?: string, permanent?: string) => ({
      base: Number(base),
      pro: pro ? Number(pro) : null,
      intervall: intervall ?? null,
      permanent: permanent ? Number(permanent) : null,
    });
    const plain = KOSTEN.exec(value);
    const scaling = KOSTEN_PRO.exec(value);
    const perUnit = NUR_PRO.exec(value);
    const permanent = KOSTEN_PERMANENT.exec(value);
    const result =
      (plain && parsed(plain[1])) ??
      (scaling && parsed(scaling[1], scaling[2], scaling[3])) ??
      (perUnit && parsed("0", perUnit[1], perUnit[2])) ??
      (permanent && parsed(permanent[1], undefined, undefined, permanent[2]));
    if (!result) unparsed.push({ field: label, value: fields.get(label) ?? "" });
    return {
      text: text(label),
      ...(result ?? { base: null, pro: null, intervall: null, permanent: null }),
      modifizierbar: fields.has(label) ? !fields.get(label)?.includes("nicht modifizierbar") : null,
    };
  };
  const steigerungsfaktor = () =>
    parse("Steigerungsfaktor", (value) => (/^[A-E]$/.test(value) ? (value as Steigerungsfaktor) : null));
  const berufsgeheimnis = () => {
    const ap = findLabel("AP-Wert");
    return {
      apWert: fields.has(ap) ? parse(ap, (value) => number(AP_WERT.exec(value)?.[1])) : null,
      apWertText: text(ap),
    };
  };
  const rezept = (required: boolean) => {
    const qs = findLabel("Qualitätsstufen");
    const stufen = qualitaetsstufen(fields, qs);
    if (!stufen && required) unparsed.push({ field: qs, value: fields.get(qs) ?? "" });
    return {
      rezepttyp: list(fields.get("Rezepttyp")),
      beschreibung: text("Rezeptbeschreibung") ?? text(name),
      ingredienzien: text(findLabel("Typische Ingred")),
      ingredienzienKosten: text(findLabel("Kosten der Ingred")),
      labor: text("Labor"),
      brauschwierigkeit: fields.has("Brauschwierigkeit") || required ? parse("Brauschwierigkeit", schwierigkeit) : null,
      brauvoraussetzungen: text("Voraussetzungen (Brauvorgang)"),
      ...berufsgeheimnis(),
      qualitaetsstufen: stufen,
      hyperpotenteWirkung: text("Hyperpotente Wirkung"),
    };
  };
  const stufe = (label: string) =>
    /\bQS\b/.test(fields.get(label) ?? "") ? null : parse(label, (value) => number(STUFE.exec(value)?.[1]));
  const spell = () => ({
    url,
    name,
    ...probe(),
    wirkung: text("Wirkung"),
    reichweite: text("Reichweite"),
    wirkungsdauer: text("Wirkungsdauer"),
    zielkategorie: list(fields.get("Zielkategorie")),
    verbreitung: list(fields.get("Verbreitung")),
    steigerungsfaktor: steigerungsfaktor(),
    anmerkung: text("Anmerkung"),
  });

  const entry = (): Entry | null => {
    if (readText(html) === "") return null;
    const kind = new URL(url).pathname.slice(1).replace(/\.html$/, "");
    if (kind === "zauber" || kind === "ritual") {
      const asp = kosten("AsP-Kosten");
      return {
        table: "zauber",
        values: {
          ...spell(),
          art: kind === "zauber" ? "zauberspruch" : "ritual",
          zauberdauer: text(kind === "zauber" ? "Zauberdauer" : "Ritualdauer"),
          aspKostenText: asp.text,
          aspKosten: asp.base,
          aspKostenPro: asp.pro,
          aspKostenIntervall: asp.intervall,
          aspKostenPermanent: asp.permanent,
          kostenModifizierbar: asp.modifizierbar,
          merkmal: list(fields.get("Merkmal")),
          reversalis: text("Reversalis"),
        },
        erweiterungen: erweiterungen(fields.get("Zaubererweiterungen")),
      };
    }
    if (kind === "liturgie" || kind === "zeremonie") {
      const kap = kosten("KaP-Kosten");
      return {
        table: "liturgie",
        values: {
          ...spell(),
          art: kind,
          liturgiedauer: text(kind === "liturgie" ? "Liturgiedauer" : "Zeremoniedauer"),
          kapKostenText: kap.text,
          kapKosten: kap.base,
          kapKostenPro: kap.pro,
          kapKostenIntervall: kap.intervall,
          kapKostenPermanent: kap.permanent,
          kostenModifizierbar: kap.modifizierbar,
        },
        erweiterungen: erweiterungen(fields.get("Liturgieerweiterungen")),
      };
    }
    if (kind === "talent") {
      return {
        table: "talent",
        values: {
          url,
          name,
          kategorie: text("Talentkategorie"),
          ...probe(),
          anwendungsgebiete: list(fields.get("Anwendungsgebiet")),
          belastung: parse(
            "Belastung",
            (value) => /^(ja|nein)$/.exec(value)?.[1] ?? (/^(ja|nein)\b/.test(value) ? "evtl." : null),
          ),
          belastungText: text("Belastung"),
          werkzeuge: text("Werkzeuge"),
          qualitaet: text("Qualität"),
          misslungeneProbe: text("Misslungene Probe"),
          kritischerErfolg: text("Kritischer Erfolg"),
          patzer: text("Patzer"),
          steigerungsfaktor: steigerungsfaktor(),
        },
      };
    }
    const [bereich, gruppe, kategorie] = parents;
    if (bereich === "Gifte und Krankheiten" && gruppe === "Gifte" && parents.length === 3) {
      const stufeLabel = findLabel("Stufe", "Giftstufe");
      return {
        table: "gift",
        values: {
          url,
          name,
          kategorie,
          stufe: stufe(stufeLabel),
          stufeText: text(stufeLabel),
          art: text("Art"),
          widerstand: text("Widerstand"),
          wirkung: text("Wirkung") ?? text("Typische Wirkung"),
          beginn: text("Beginn"),
          dauer: text("Dauer"),
          kosten: text("Kosten") ?? text(findLabel("Kosten (Kauf", "Wert", "Preis")),
          anmerkung: text("Anmerkung"),
          ...rezept(false),
        },
      };
    }
    if (bereich === "Gifte und Krankheiten" && gruppe === "Krankheiten" && parents.length === 3) {
      return {
        table: "krankheit",
        values: {
          url,
          name,
          kategorie,
          stufe: stufe("Stufe"),
          widerstand: text("Widerstand"),
          verlauf: text("Verlauf"),
          inkubationszeit: text("Inkubationszeit"),
          schaden:
            ["Schaden", "Gelungene Krankheitsprobe", "Misslungene Krankheitsprobe"]
              .filter((label) => fields.get(label))
              .map((label) => (label === "Schaden" ? fields.get(label) : `**${label}:** ${fields.get(label)}`))
              .join("\n\n") || null,
          dauer: text("Dauer"),
          ursachen: text("Ursachen"),
          behandlung: text("Behandlung"),
          gegenmittel: text("Gegenmittel"),
          anmerkung: text(findLabel("Anmerkung")),
          ...berufsgeheimnis(),
        },
      };
    }
    if (parents.join(" > ") === "Herbarium > Pflanzen") {
      const suche = findLabel("Suchschwierigkeit");
      return {
        table: "pflanze",
        values: {
          url,
          name,
          pflanzentyp: list(fields.get("Pflanzentyp")),
          alternativeNamen: text(findLabel("Alternative Namen", "Alternativer Name")),
          verbreitung: text("Verbreitung"),
          suchschwierigkeit: fields.has(suche)
            ? parse(suche, schwierigkeit)
            : schwierigkeit(SUCHSCHWIERIGKEIT.exec(fields.get("Verbreitung") ?? "")?.[1] ?? ""),
          bestimmungsschwierigkeit: fields.has("Bestimmungsschwierigkeit")
            ? parse("Bestimmungsschwierigkeit", schwierigkeit)
            : null,
          anwendungen: fields.has("Anwendungen")
            ? parse("Anwendungen", (value) =>
                ANWENDUNGEN.test(firstLine(value)) ? firstLine(value).split("/").map(Number) : null,
              )
            : null,
          wirkung: text("Wirkung"),
          verarbeitet: text("Verarbeitet"),
          preis: text("Preis"),
          rezepte: text("Rezepte"),
          alltagsarzneien: text("Alltagsarzneien und Volksbrauchtum"),
          haltbarkeit: text("Haltbarkeit"),
          wissen: text(findLabel("Was weiß")) ?? sections("QS 1", "QS 2", "QS 3+"),
          anmerkung: text("Anmerkung"),
        },
      };
    }
    if (parents.join(" > ") === "Herbarium > Rezepte > Alchimistische Rezepte > Elixiere") {
      return { table: "elixier", values: { url, name, wirkung: text("Wirkung"), ...rezept(true) } };
    }
    const art = /Patzertabelle\b/.test(name) ? "patzer" : parents.at(-1) === "Kritische Erfolge" ? "kritisch" : null;
    if (art) {
      const ergebnisse = wurfergebnisse(readBlocks(html));
      if (ergebnisse.length === 0) unparsed.push({ field: "Ergebnis (2W6)", value: "" });
      return { table: "wurftabelle", values: { url, name, art }, ergebnisse };
    }
    const apLabel = findLabel("AP-Wert");
    const apZeilen = [...readBlocks(html).matchAll(AP_ZEILE)].map(([, ap]) => ap);
    const apWertText = text(apLabel)?.replace(/^\*\*(.+?)\*\*/, "$1") ?? apZeilen[0] ?? null;
    const abenteuerpunkte = () => {
      const [ap = ""] = (apWertText ?? "").replace(/[–−]/g, "-").split("\n\n");
      const [wert, ...weitere] = new Set(ap.replace(/\([^)]*\)/g, "").match(/[+-]?\d+(?= (?:Abenteuerpunk|AP\b)|$)/g));
      return {
        apWert: weitere.length === 0 && ABENTEUERPUNKTE.test(ap) ? number(wert) : null,
        apWertText,
      };
    };
    const sonderfertigkeit = SONDERFERTIGKEIT_ART[gruppe ?? ""];
    const voraussetzungen = text(findLabel("Voraussetzung"));
    const uebersicht = apZeilen.length > 1;
    if (
      bereich === "Sonderfertigkeiten" &&
      sonderfertigkeit &&
      (voraussetzungen || apWertText || fields.has("AsP-Kosten")) &&
      !uebersicht
    ) {
      return {
        table: "sonderfertigkeit",
        values: {
          url,
          name,
          art: sonderfertigkeit,
          kategorie: kategorie ?? null,
          voraussetzungen,
          regel: text(findLabel("Regel")) ?? text("Wirkung") ?? sections("Schutzkreis", "Bannkreis") ?? text(name),
          kampftechniken: list(fields.get(findLabel("Kampftechnik"))),
          erschwernis: text("Erschwernis"),
          aspKosten: text("AsP-Kosten"),
          merkmal: text("Merkmal"),
          volumen: einzelwert("Volumen", fields.get("Volumen") ?? ""),
          aspekt: text("Aspekt"),
          ...abenteuerpunkte(),
          anmerkung: text("Anmerkung"),
        },
      };
    }
    if (bereich === "Vor- und Nachteile" && fields.has(apLabel)) {
      return {
        table: "vorteil",
        values: {
          url,
          name,
          art: parents.slice(1).some((parent) => parent.startsWith("Nachteil")) ? "nachteil" : "vorteil",
          tier: gruppe === "Tiervor- und -nachteile",
          voraussetzungen,
          regel: text("Regel"),
          ...abenteuerpunkte(),
          anmerkung: text("Anmerkung"),
        },
      };
    }
    const werte = bereich === "Rüstkammer" ? stats(readBlocks(html)) : new Map<string, string>();
    const wert = (key: string) => werte.get(key)?.replace(/[–−]/g, "-") ?? "";
    if (gruppe === "Waffen" && werte.has("RW") && wert("Preis") !== "je nach Waffe") {
      const ls = wert("L+S");
      const [, leiteigenschaft, , , schwelle] = LEIT_SCHWELLE.exec(ls) ?? [];
      if (!leiteigenschaft && !["", "-", "keine"].includes(ls)) unparsed.push({ field: "L+S", value: ls });
      const [at = wert("AT-Mod") || wert("AT-MOD"), pa = wert("PA-Mod")] = werte.has("AT/PA-Mod")
        ? wert("AT/PA-Mod").split("/")
        : [];
      return {
        table: "waffe",
        values: {
          url,
          name,
          kampftechnik: werte.get("Kampftechnik") ?? kategorie ?? null,
          tp: werte.get("TP") ?? null,
          leiteigenschaft: leiteigenschaft ? (leiteigenschaft.split("/") as Eigenschaft[]) : null,
          schadensschwelle: number(schwelle),
          attackeMod: zahl("AT-Mod", at.trim(), unparsed),
          paradeMod: zahl("PA-Mod", pa.trim(), unparsed),
          reichweite: werte.get("RW") ?? null,
          ladezeit: einzelwert("LZ", wert("LZ")),
          munition: werte.get("Munition") ?? null,
          gewicht: werte.get("Gewicht") ?? null,
          laenge: werte.get("Länge") ?? null,
          preis: werte.get("Preis") ?? null,
          komplexitaet: werte.get("Komplexität") ?? null,
          vorteil: text(findLabel("Waffenvorteil")),
          nachteil: text(findLabel("Waffennachteil")),
          anmerkung: text(findLabel("Anmerkung")),
        },
      };
    }
    if (gruppe === "Rüstung" && werte.has("Rüstungsschutz")) {
      return {
        table: "ruestung",
        values: {
          url,
          name,
          kategorie: kategorie ?? null,
          rs: zahl("Rüstungsschutz", wert("Rüstungsschutz"), unparsed),
          be: zahl("Belastungsstufe", wert(werte.has("Belastungsstufe") ? "Belastungsstufe" : "Belastung (Stufe)"), unparsed),
          abzuege: werte.get("zusätzliche Abzüge") ?? null,
          gewicht: werte.get("Gewicht") ?? null,
          preis: werte.get("Preis") ?? null,
          komplexitaet: werte.get("Komplexität") ?? null,
          vorteil: text(findLabel("Rüstungsvorteil", "Waffenvorteil")),
          nachteil: text(findLabel("Rüstungsnachteil", "Waffennachteil")),
          anmerkung: text("Anmerkung"),
        },
      };
    }
    const markdown = parents[0] === "Bestiarium" ? readText(html) : "";
    const withoutFootnotes = markdown.replaceAll("\\*", "");
    const plain = withoutFootnotes.replaceAll("**", "");
    if (WERTEBLOCK.test(plain)) {
      const wert = (name: string) => wertPattern(name).exec(plain)?.[1]?.replace(/[–−]/g, "-").replace("- ", "-") ?? "";
      const rsBe = wert("RS/BE");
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
          werte:
            markdown
              .split("\n")
              .filter((line) => WERTE_ZEILE.test(line.replaceAll("\\*", "")))
              .join("\n") || null,
          ...Object.fromEntries(WERTE.map((name) => [name.toLowerCase(), zahl(name, wert(name), unparsed)])),
          gsText: GS_ZEILE.exec(plain)?.[1]?.trim() ?? null,
          vw: zahl("VW", wert("(?:VW|AW)"), unparsed),
          rs: rsBe === "" ? zahl("RS", wert("RS"), unparsed) : number(rs),
          be: number(be),
          aktionen: zahl("Aktionen", wert("Aktionen"), unparsed),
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
        angriffe: angriffe(markdown, unparsed),
        kunde: kunde(markdown),
      };
    }
    if (kind === "kampftechnik") {
      return {
        table: "kampftechnik",
        values: {
          url,
          name,
          kategorie: text("Kampftechnikkategorie"),
          leiteigenschaft: parse("Leiteigenschaft", (value) => {
            const names = list(value).map((item) => EIGENSCHAFTEN[item]);
            return names.length > 0 && names.every((item) => item !== undefined) ? (names as Eigenschaft[]) : null;
          }),
          besonderheiten: text("Besonderheiten"),
          steigerungsfaktor: steigerungsfaktor(),
        },
      };
    }
    return null;
  };

  return {
    entry: entry(),
    publikationen: publikationen(
      grid.get("Publikation(en)") ??
        readText(html)
          .replaceAll("**", "")
          .split(/Publikation(?:\(en\)|en)?:/)[1],
      unparsed,
    ),
    unparsed,
  };
}
