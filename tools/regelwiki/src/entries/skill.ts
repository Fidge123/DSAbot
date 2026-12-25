import type { schema } from "@dsabot/db";
import type { Detail, Eigenschaft, EntryOf } from "./entry.ts";
import { ATTRIBUTE, columns, type GamePage, list, toNumber } from "./page.ts";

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
const PROBE = new RegExp(
  `^${ATTRIBUTE}/${ATTRIBUTE}/${ATTRIBUTE}(?: \\((?:modifiziert durch|erschwert um) ((?:SK|ZK)(?:/2)?)\\))?`,
);
const KOSTEN = /^(?<base>\d+)(?: (?:AsP|KaP))?$/i;
const KOSTEN_PRO =
  /^(?<base>\d+) (?:AsP|KaP)(?: \(Aktivierung[^)]*\)| für die erste Person)?(?:,? \+ ?|, )(?<pro>\d+)(?: (?:AsP|KaP))? (?:pro|für) (?<intervall>[^,+]+)$/i;
const NUR_PRO = /^(?<pro>\d+) (?:AsP|KaP) pro (?<intervall>[^,+]+)$/i;
const KOSTEN_PERMANENT = /^(?<base>\d+) (?:AsP|KaP),? \(?davon (?<permanent>\d+)(?: (?:AsP|KaP))? permanent\)?$/i;
const TRADITIONEN = /^\*\*Verbreitung\*\*: (.+)/;
const ERWEITERUNG = /^- _?(.+?)_? \(FW (\d+), (\d+) AP\):?$/;

function erweiterungen(value: string | null): Detail<"zaubererweiterung">[] {
  const result: Detail<"zaubererweiterung">[] = [];
  for (const section of (value ?? "").split("\n\n")) {
    const [first = "", ...rest] = section.split("\n");
    const [, name, fw, ap] = ERWEITERUNG.exec(first) ?? [];
    const last = result.at(-1);
    if (name && fw && ap) result.push({ name, fw: Number(fw), ap: Number(ap), text: rest.join("\n") });
    else if (last) last.text = [last.text, section].filter(Boolean).join("\n\n");
  }
  return result;
}

function probe({ text, unparsed }: GamePage) {
  const value = text("Probe");
  const [match, first, second, third, modifikator = null] = PROBE.exec(value ?? "") ?? [];
  if (value !== null && match !== value) unparsed.push({ field: "Probe", value });
  return {
    probe: first && second && third ? ([first, second, third] as Eigenschaft[]) : null,
    probeModifikator: modifikator,
    probeText: value,
  };
}

function kosten({ text, parse }: GamePage, label: string) {
  const costs = parse(label, (value) => {
    const plain = value
      .replace(/\((?:alle )?Kosten (?:sind )?nicht modifizierbar\)/g, "")
      .replace(/(\d+) davon permanent/, "davon $1 permanent")
      .trim();
    return [KOSTEN, KOSTEN_PRO, NUR_PRO, KOSTEN_PERMANENT].map((pattern) => pattern.exec(plain)?.groups).find(Boolean) ?? null;
  });
  const value = text(label);
  return {
    text: value,
    base: costs ? Number(costs.base ?? 0) : null,
    pro: toNumber(costs?.pro),
    intervall: costs?.intervall ?? null,
    permanent: toNumber(costs?.permanent),
    modifizierbar: value === null ? null : !value.includes("nicht modifizierbar"),
  };
}

const steigerungsfaktor = ({ parse }: GamePage) =>
  parse("Steigerungsfaktor", (value) => (/^[A-E]$/.test(value) ? (value as Steigerungsfaktor) : null));

const spell = (page: GamePage) => ({
  ...probe(page),
  ...columns(page.text, "Wirkung", "Reichweite", "Anmerkung"),
  wirkungsdauer: page.textStarting("Wirkungsdauer"),
  zielkategorie: list(page.text("Zielkategorie")),
  verbreitung: list(
    page.textStarting("Verbreitung", "Musiktradition", "Stammestradition") ??
      TRADITIONEN.exec(page.text("Anmerkung") ?? "")?.[1],
  ),
  steigerungsfaktor: steigerungsfaktor(page),
});

export function readZauber(page: GamePage, art: string): EntryOf<"zauber"> {
  const { text, textStarting } = page;
  const asp = kosten(page, "AsP-Kosten");
  return {
    table: "zauber",
    values: {
      ...spell(page),
      art,
      zauberdauer: textStarting("Zauberdauer", "Ritualdauer", "Dauer", "Herstellungszeit"),
      aspKostenText: asp.text,
      aspKosten: asp.base,
      aspKostenPro: asp.pro,
      aspKostenIntervall: asp.intervall,
      aspKostenPermanent: asp.permanent,
      kostenModifizierbar: art === "zauberspruch" || art === "ritual" ? asp.modifizierbar : null,
      merkmal: list(text("Merkmal")),
      talent: text("Talent"),
      voraussetzungen: textStarting("Voraussetzung"),
      reversalis: text("Reversalis"),
    },
    zaubererweiterung: erweiterungen(text("Zaubererweiterungen")),
  };
}

export function readLiturgie(page: GamePage, art: string): EntryOf<"liturgie"> {
  const { text, textStarting } = page;
  const kap = kosten(page, "KaP-Kosten");
  return {
    table: "liturgie",
    values: {
      ...spell(page),
      art,
      liturgiedauer: textStarting("Liturgiedauer", "Zeremoniedauer"),
      kapKostenText: kap.text,
      kapKosten: kap.base,
      kapKostenPro: kap.pro,
      kapKostenIntervall: kap.intervall,
      kapKostenPermanent: kap.permanent,
      kostenModifizierbar: kap.modifizierbar,
    },
    liturgieerweiterung: erweiterungen(text("Liturgieerweiterungen")),
  };
}

export function readTalent(page: GamePage): EntryOf<"talent"> {
  const { text, parse } = page;
  return {
    table: "talent",
    values: {
      kategorie: text("Talentkategorie"),
      ...probe(page),
      anwendungsgebiete: list(text("Anwendungsgebiet")),
      belastung: parse(
        "Belastung",
        (value) => /^(ja|nein)$/.exec(value)?.[1] ?? (/^(ja|nein)\b/.test(value) ? "evtl." : null),
      ),
      belastungText: text("Belastung"),
      ...columns(text, "Werkzeuge", "Patzer"),
      qualitaet: text("Qualität"),
      misslungeneProbe: text("Misslungene Probe"),
      kritischerErfolg: text("Kritischer Erfolg"),
      steigerungsfaktor: steigerungsfaktor(page),
    },
  };
}

export function readKampftechnik(page: GamePage): EntryOf<"kampftechnik"> {
  const { text, parse } = page;
  return {
    table: "kampftechnik",
    values: {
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
