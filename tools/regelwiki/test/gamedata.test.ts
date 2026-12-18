import { expect, test } from "vitest";
import { readGameData } from "../src/gamedata.ts";
import { DEFAULT_BASE, parsePage } from "../src/parse.ts";
import { page, RULE, rule, SPELL, spell } from "./pages.ts";

const read = (url: string, html: string) => {
  const parsed = parsePage(html, url);
  return readGameData(url, parsed.title, parsed.html);
};

const grid = (title: string, fields: Record<string, string>) =>
  page(
    ["Regeln", title],
    `<div class="grid"><div class="header">${title}</div><div class="body">${Object.entries(fields)
      .map(([label, value]) => `<div class="spalte1">${label}</div><div>${value}</div>`)
      .join("")}</div></div>`,
  );

test("reads a spell with its extensions and publications", () => {
  expect(read(SPELL, spell())).toEqual({
    entry: {
      table: "zauber",
      values: expect.objectContaining({
        url: SPELL,
        name: "Funkenflug",
        art: "zauberspruch",
        probe: ["MU", "KL", "IN"],
        probeModifikator: null,
        wirkung: "Funken fliegen.\n\nEs brennt.",
        aspKostenText: "8 AsP",
        aspKosten: 8,
        kostenModifizierbar: true,
        zielkategorie: ["Wesen", "Objekte (klein, leicht)"],
        merkmal: [],
        steigerungsfaktor: "B",
        reversalis: null,
      }),
      erweiterungen: [{ name: "Heller Funke", fw: 8, ap: 1, text: "Es leuchtet." }],
    },
    publikationen: [
      { buch: "Grundbuch", auflage: null, seite: "12" },
      { buch: "Funkenbuch", auflage: null, seite: "3" },
    ],
    unparsed: [],
  });
  const other = (text: string) => read(RULE, page(["Regeln", "Hammerschlag"], `<p>Publikation: ${text}</p>`));
  expect(other("Regelwerk (3. überarb. Aufl.) Seite 216")).toMatchObject({
    publikationen: [{ buch: "Regelwerk", auflage: 3, seite: "216" }],
    unparsed: [],
  });
  expect(other("")).toMatchObject({ publikationen: [], unparsed: [{ field: "Publikation", value: "" }] });
});

test("keeps the text of values it cannot read and reports them", () => {
  const { entry, unparsed } = read(SPELL, spell("8 AsP bzw. 16 AsP", "MU/KL/IN (modifiziert durch SK oder ZK)"));
  expect(entry?.values).toMatchObject({
    probe: ["MU", "KL", "IN"],
    probeModifikator: null,
    probeText: "MU/KL/IN (modifiziert durch SK oder ZK)",
    aspKostenText: "8 AsP bzw. 16 AsP",
    aspKosten: null,
  });
  expect(unparsed).toEqual([
    { field: "AsP-Kosten", value: "8 AsP bzw. 16 AsP" },
    { field: "Probe", value: "MU/KL/IN (modifiziert durch SK oder ZK)" },
  ]);
  const ritual = read(
    `${DEFAULT_BASE}ritual.html?ritual=Funkenflug`,
    spell("16 (Kosten sind nicht modifizierbar)", "MU/KL/IN (modifiziert durch SK)"),
  );
  expect(ritual.entry?.values).toMatchObject({
    art: "ritual",
    probeModifikator: "SK",
    aspKosten: 16,
    kostenModifizierbar: false,
  });
});

test("reads costs with a part per interval or a permanent part", () => {
  const costs = (text: string) => {
    const { aspKosten, aspKostenPro, aspKostenIntervall, aspKostenPermanent } = (read(SPELL, spell(text)).entry?.values ??
      {}) as Record<string, unknown>;
    return [aspKosten, aspKostenPro, aspKostenIntervall, aspKostenPermanent];
  };
  expect(costs("4 AsP (Aktivierung des Zaubers) + 2 AsP pro 5 Minuten")).toEqual([4, 2, "5 Minuten", null]);
  expect(costs("8 AsP + 1 AsP pro Meile (Kosten sind nicht modifizierbar)")).toEqual([8, 1, "Meile", null]);
  expect(costs("4 AsP pro Doppelgänger")).toEqual([0, 4, "Doppelgänger", null]);
  expect(costs("64 AsP, 16 davon permanent")).toEqual([64, null, null, 16]);
  expect(costs("32 Asp (davon 8 AsP permanent)")).toEqual([32, null, null, 8]);
});

test("reads talents, combat techniques and the publications of static pages", () => {
  const talent = grid("Schleichen", {
    "Probe:": "MU/IN/GE",
    Belastung: "nein, eventuell ja bei Glocken",
    "Steigerungsfaktor:": "A",
  });
  expect(read(`${DEFAULT_BASE}talent.html?talent=Schleichen`, talent).entry?.values).toMatchObject({
    probe: ["MU", "IN", "GE"],
    belastung: "evtl.",
    belastungText: "nein, eventuell ja bei Glocken",
    steigerungsfaktor: "A",
  });
  const technik = grid("Keulen", { "Leiteigenschaft:": "Gewandheit, Körperkraft", "Steigerungsfaktor:": "?" });
  expect(read(`${DEFAULT_BASE}kampftechnik.html?kampftechnik=Keulen`, technik)).toMatchObject({
    entry: { values: { leiteigenschaft: ["GE", "KK"], steigerungsfaktor: null } },
    unparsed: [{ field: "Steigerungsfaktor", value: "?" }],
  });
  expect(read(RULE, rule())).toEqual({
    entry: null,
    publikationen: [
      { buch: "Grundbuch", auflage: 2, seite: "250" },
      { buch: "Hammerbuch", auflage: null, seite: "7 f." },
    ],
    unparsed: [],
  });
  const other = (text: string) => read(RULE, page(["Regeln", "Hammerschlag"], `<p>Publikation: ${text}</p>`));
  expect(other("Regelwerk (3. überarb. Aufl.) Seite 216")).toMatchObject({
    publikationen: [{ buch: "Regelwerk", auflage: 3, seite: "216" }],
    unparsed: [],
  });
  expect(other("Funkenbuch, Seiten 12–14, 30")).toMatchObject({
    publikationen: [{ buch: "Funkenbuch", auflage: null, seite: "12–14, 30" }],
    unparsed: [],
  });
  expect(other("")).toMatchObject({ publikationen: [], unparsed: [{ field: "Publikation", value: "" }] });
});
