import type { schema } from "@dsabot/db";
import type { Eigenschaft, EntryOf, Erweiterung } from "./entry.ts";
import { ATTRIBUTE, type GamePage, list, toNumber } from "./page.ts";

type Steigerungsfaktor = (typeof schema.steigerungsfaktor.enumValues)[number];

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
const PROBE = new RegExp(`^${ATTRIBUTE}/${ATTRIBUTE}/${ATTRIBUTE}(.*)$`);
const MODIFIKATOR = /^\((?:modifiziert durch|erschwert um) (SK|ZK)\)$/;
const KOSTEN = /^(?<base>\d+)(?: (?:AsP|KaP))?$/i;
const KOSTEN_PRO =
  /^(?<base>\d+) (?:AsP|KaP)(?: \(Aktivierung[^)]*\))?(?:,? \+ ?|, )(?<pro>\d+)(?: (?:AsP|KaP))? (?:pro|für) (?<intervall>[^,+]+)$/i;
const NUR_PRO = /^(?<pro>\d+) (?:AsP|KaP) pro (?<intervall>[^,+]+)$/i;
const KOSTEN_PERMANENT = /^(?<base>\d+) (?:AsP|KaP),? \(?davon (?<permanent>\d+)(?: (?:AsP|KaP))? permanent\)?$/i;
const ERWEITERUNG = /^- _?(.+?)_? \(FW (\d+), (\d+) AP\):?$/;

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

function probe({ fields, text, unparsed }: GamePage) {
  const [, first, second, third, rest = ""] = PROBE.exec(fields.get("Probe") ?? "") ?? [];
  const modifikator = MODIFIKATOR.exec(rest.trim());
  if (!first || (rest.trim() !== "" && !modifikator)) unparsed.push({ field: "Probe", value: fields.get("Probe") ?? "" });
  return {
    probe: first && second && third ? ([first, second, third] as Eigenschaft[]) : null,
    probeModifikator: modifikator?.[1] ?? null,
    probeText: text("Probe"),
  };
}

function kosten({ fields, text, unparsed }: GamePage, label: string) {
  const value = (fields.get(label) ?? "")
    .replace(/\((?:alle )?Kosten (?:sind )?nicht modifizierbar\)/g, "")
    .replace(/(\d+) davon permanent/, "davon $1 permanent")
    .replace(/\*/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const costs = [KOSTEN, KOSTEN_PRO, NUR_PRO, KOSTEN_PERMANENT].map((pattern) => pattern.exec(value)?.groups).find(Boolean);
  if (!costs) unparsed.push({ field: label, value: fields.get(label) ?? "" });
  return {
    text: text(label),
    base: costs ? Number(costs.base ?? 0) : null,
    pro: toNumber(costs?.pro),
    intervall: costs?.intervall ?? null,
    permanent: toNumber(costs?.permanent),
    modifizierbar: fields.has(label) ? !fields.get(label)?.includes("nicht modifizierbar") : null,
  };
}

const steigerungsfaktor = ({ parse }: GamePage) =>
  parse("Steigerungsfaktor", (value) => (/^[A-E]$/.test(value) ? (value as Steigerungsfaktor) : null));

const spell = (page: GamePage) => ({
  url: page.url,
  name: page.name,
  ...probe(page),
  wirkung: page.text("Wirkung"),
  reichweite: page.text("Reichweite"),
  wirkungsdauer: page.text("Wirkungsdauer"),
  zielkategorie: list(page.fields.get("Zielkategorie")),
  verbreitung: list(page.fields.get("Verbreitung")),
  steigerungsfaktor: steigerungsfaktor(page),
  anmerkung: page.text("Anmerkung"),
});

export function readZauber(page: GamePage, art: "zauberspruch" | "ritual"): EntryOf<"zauber"> {
  const { fields, text } = page;
  const asp = kosten(page, "AsP-Kosten");
  return {
    table: "zauber",
    values: {
      ...spell(page),
      art,
      zauberdauer: text(art === "zauberspruch" ? "Zauberdauer" : "Ritualdauer"),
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

export function readLiturgie(page: GamePage, art: "liturgie" | "zeremonie"): EntryOf<"liturgie"> {
  const { fields, text } = page;
  const kap = kosten(page, "KaP-Kosten");
  return {
    table: "liturgie",
    values: {
      ...spell(page),
      art,
      liturgiedauer: text(art === "liturgie" ? "Liturgiedauer" : "Zeremoniedauer"),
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

export function readTalent(page: GamePage): EntryOf<"talent"> {
  const { url, name, fields, text, parse } = page;
  return {
    table: "talent",
    values: {
      url,
      name,
      kategorie: text("Talentkategorie"),
      ...probe(page),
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
      steigerungsfaktor: steigerungsfaktor(page),
    },
  };
}

export function readKampftechnik(page: GamePage): EntryOf<"kampftechnik"> {
  const { url, name, text, parse } = page;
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
      steigerungsfaktor: steigerungsfaktor(page),
    },
  };
}
