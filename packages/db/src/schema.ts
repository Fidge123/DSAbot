import type { AnyPgColumn, PgColumnBuilderBase } from "drizzle-orm/pg-core";
import { bigint, boolean, integer, pgEnum, pgTable, primaryKey, serial, text, timestamp, unique } from "drizzle-orm/pg-core";

// Timestamps are UTC without a time zone.
const utc = (name: string) => timestamp(name, { mode: "date" }).notNull();

export const channel = pgTable("channel", {
  id: text().primaryKey(),
  server: text().notNull(),
  addedAt: utc("added_at"),
  addedBy: text("added_by").notNull(),
});

export const note = pgTable(
  "note",
  {
    key: text().notNull(),
    value: bigint({ mode: "bigint" }).notNull(),
    server: text().notNull(),
    changedAt: utc("changed_at"),
    changedBy: text("changed_by").notNull(),
  },
  (table) => [primaryKey({ name: "note_pkey", columns: [table.key, table.server] })],
);

export const statistic = pgTable("statistic", {
  id: serial().primaryKey(),
  user: text().notNull(),
  rollType: text("roll_type").notNull(),
  rolls: integer().array().notNull(),
  sides: integer().notNull(),
  server: text().notNull(),
  createdAt: utc("created_at"),
});

export const regelwiki = pgTable("regelwiki", {
  url: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull(),
  parents: text().array().notNull(),
  lastSeen: utc("last_seen"),
  removedAt: timestamp("removed_at", { mode: "date" }),
});

export const versionSource = pgEnum("version_source", ["crawl", "wayback"]);

export const regelwikiVersion = pgTable(
  "regelwiki_version",
  {
    url: text()
      .notNull()
      .references(() => regelwiki.url),
    seenFrom: utc("seen_from"),
    changedAfter: timestamp("changed_after", { mode: "date" }),
    source: versionSource().notNull().default("crawl"),
    originalUrl: text("original_url"),
    textHash: text("text_hash").notNull(),
    html: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.url, table.seenFrom] })],
);

export const publikation = pgTable(
  "publikation",
  {
    url: text()
      .notNull()
      .references(() => regelwiki.url),
    buch: text().notNull(),
    auflage: integer(),
    seite: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.url, table.buch, table.seite] })],
);

export const eigenschaft = pgEnum("eigenschaft", ["MU", "KL", "IN", "CH", "FF", "GE", "KO", "KK"]);
export const steigerungsfaktor = pgEnum("steigerungsfaktor", ["A", "B", "C", "D", "E"]);

const wikiUrl = () =>
  text()
    .notNull()
    .references(() => regelwiki.url);

const gameData = {
  id: serial().primaryKey(),
  url: wikiUrl(),
  name: text().notNull(),
};

// A function, because Drizzle keeps the name of the unique constraint in the column object, so tables cannot share it.
const gameDataByUrl = () => ({ ...gameData, url: wikiUrl().unique() });

const gameDataByName = () => ({ ...gameData, name: text().notNull().unique() });

const namenUndBeschreibung = {
  alternativeNamen: text("alternative_namen"),
  beschreibung: text(),
};

const abenteuerpunkte = {
  apWert: integer("ap_wert"),
  apWertText: text("ap_wert_text"),
};

const probe = {
  probe: eigenschaft().array(),
  probeModifikator: text("probe_modifikator"),
  probeText: text("probe_text"),
};

const spell = {
  ...gameData,
  nameEn: text("name_en"),
  art: text().notNull(),
  ...probe,
  wirkung: text(),
  reichweite: text(),
  wirkungsdauer: text(),
  zielkategorie: text().array().notNull(),
  verbreitung: text().array().notNull(),
  steigerungsfaktor: steigerungsfaktor(),
  anmerkung: text(),
};

const detailTable = <Name extends string, Columns extends Record<string, PgColumnBuilderBase>>(
  name: Name,
  parent: string,
  parentId: () => AnyPgColumn,
  columns: Columns,
) =>
  pgTable(
    name,
    {
      eintragId: integer(parent).notNull().references(parentId, { onDelete: "cascade" }),
      nr: integer().notNull(),
      ...columns,
    },
    (table) => [primaryKey({ columns: [table.eintragId, table.nr] })],
  );

const extension = {
  name: text().notNull(),
  fw: integer().notNull(),
  ap: integer().notNull(),
  text: text().notNull(),
};

export const zauber = pgTable(
  "zauber",
  {
    ...spell,
    zauberdauer: text(),
    aspKostenText: text("asp_kosten_text"),
    aspKosten: integer("asp_kosten"),
    aspKostenPro: integer("asp_kosten_pro"),
    aspKostenIntervall: text("asp_kosten_intervall"),
    aspKostenPermanent: integer("asp_kosten_permanent"),
    kostenModifizierbar: boolean("kosten_modifizierbar"),
    merkmal: text().array().notNull(),
    reversalis: text(),
  },
  (table) => [unique().on(table.art, table.name)],
);

export const zaubererweiterung = detailTable("zaubererweiterung", "zauber_id", () => zauber.id, extension);

export const liturgie = pgTable(
  "liturgie",
  {
    ...spell,
    liturgiedauer: text(),
    kapKostenText: text("kap_kosten_text"),
    kapKosten: integer("kap_kosten"),
    kapKostenPro: integer("kap_kosten_pro"),
    kapKostenIntervall: text("kap_kosten_intervall"),
    kapKostenPermanent: integer("kap_kosten_permanent"),
    kostenModifizierbar: boolean("kosten_modifizierbar"),
  },
  (table) => [unique().on(table.art, table.name)],
);

export const liturgieerweiterung = detailTable("liturgieerweiterung", "liturgie_id", () => liturgie.id, extension);

export const talent = pgTable("talent", {
  ...gameDataByName(),
  nameEn: text("name_en"),
  kategorie: text(),
  ...probe,
  anwendungsgebiete: text().array().notNull(),
  belastung: text(),
  belastungText: text("belastung_text"),
  werkzeuge: text(),
  qualitaet: text(),
  misslungeneProbe: text("misslungene_probe"),
  kritischerErfolg: text("kritischer_erfolg"),
  patzer: text(),
  steigerungsfaktor: steigerungsfaktor(),
});

export const kampftechnik = pgTable("kampftechnik", {
  ...gameDataByName(),
  nameEn: text("name_en"),
  kategorie: text(),
  leiteigenschaft: eigenschaft().array(),
  besonderheiten: text(),
  steigerungsfaktor: steigerungsfaktor(),
});

const rezept = {
  rezepttyp: text().array().notNull(),
  ...namenUndBeschreibung,
  ingredienzien: text(),
  ingredienzienKosten: text("ingredienzien_kosten"),
  labor: text(),
  brauschwierigkeit: integer(),
  brauvoraussetzungen: text(),
  ...abenteuerpunkte,
  hyperpotenteWirkung: text("hyperpotente_wirkung"),
};

export const gift = pgTable("gift", {
  ...gameDataByName(),
  kategorie: text(),
  stufe: integer(),
  stufeText: text("stufe_text"),
  art: text(),
  widerstand: text(),
  wirkung: text(),
  beginn: text(),
  dauer: text(),
  kosten: text(),
  anmerkung: text(),
  ...rezept,
});

export const krankheit = pgTable("krankheit", {
  ...gameDataByName(),
  kategorie: text(),
  stufe: integer(),
  widerstand: text(),
  verlauf: text(),
  inkubationszeit: text(),
  schaden: text(),
  dauer: text(),
  ursachen: text(),
  behandlung: text(),
  gegenmittel: text(),
  ...namenUndBeschreibung,
  anmerkung: text(),
  ...abenteuerpunkte,
});

export const elixier = pgTable("elixier", {
  ...gameDataByName(),
  wirkung: text(),
  kosten: text(),
  ...rezept,
  qualitaetsstufen: text().array(),
});

export const pflanze = pgTable("pflanze", {
  ...gameDataByName(),
  pflanzentyp: text().array().notNull(),
  ...namenUndBeschreibung,
  verbreitung: text(),
  haeufigkeit: text(),
  suchschwierigkeit: integer(),
  bestimmungsschwierigkeit: integer(),
  anwendungen: integer().array(),
  wirkung: text(),
  preis: text(),
  rezepte: text(),
  alltagsarzneien: text(),
  haltbarkeit: text(),
  wissen: text(),
  anmerkung: text(),
});

export const sonderfertigkeit = pgTable("sonderfertigkeit", {
  ...gameDataByUrl(),
  art: text({ enum: ["profan", "magisch", "karmal", "tierisch"] }).notNull(),
  kategorie: text(),
  typ: text(),
  voraussetzungen: text(),
  regel: text(),
  erweiterteSonderfertigkeiten: text("erweiterte_sonderfertigkeiten").array().notNull(),
  kampftechniken: text().array().notNull(),
  erschwernis: text(),
  aspKostenText: text("asp_kosten_text"),
  merkmal: text().array().notNull(),
  volumen: integer(),
  volumenText: text("volumen_text"),
  aspekt: text(),
  ...abenteuerpunkte,
  anmerkung: text(),
});

export const vorteil = pgTable("vorteil", {
  ...gameDataByUrl(),
  art: text({ enum: ["vorteil", "nachteil"] }).notNull(),
  tier: boolean().notNull(),
  voraussetzungen: text(),
  regel: text(),
  ...abenteuerpunkte,
  anmerkung: text(),
});

export const waffe = pgTable("waffe", {
  ...gameDataByUrl(),
  kampftechnik: text(),
  tp: text(),
  leiteigenschaft: eigenschaft().array(),
  schadensschwelle: integer(),
  attackeMod: integer("attacke_mod"),
  paradeMod: integer("parade_mod"),
  reichweite: text(),
  ladezeit: integer(),
  munition: text(),
  gewicht: text(),
  laenge: text(),
  preis: text(),
  komplexitaet: text(),
  vorteil: text(),
  nachteil: text(),
  anmerkung: text(),
});

export const ruestung = pgTable("ruestung", {
  ...gameDataByUrl(),
  kategorie: text(),
  rs: integer(),
  be: integer(),
  abzuege: text(),
  gewicht: text(),
  preis: text(),
  komplexitaet: text(),
  vorteil: text(),
  nachteil: text(),
  anmerkung: text(),
});

export const kreatur = pgTable("kreatur", {
  ...gameDataByUrl(),
  kategorie: text(),
  alternativeNamen: text("alternative_namen"),
  groesse: text(),
  gewicht: text(),
  werte: text(),
  mu: integer(),
  kl: integer(),
  in: integer(),
  ch: integer(),
  ff: integer(),
  ge: integer(),
  ko: integer(),
  kk: integer(),
  lep: integer(),
  asp: integer(),
  kap: integer(),
  ini: integer(),
  vw: integer(),
  sk: integer(),
  zk: integer(),
  gs: integer(),
  gsText: text("gs_text"),
  rs: integer(),
  be: integer(),
  aktionen: integer(),
  vorteileNachteile: text("vorteile_nachteile"),
  sonderfertigkeiten: text(),
  talente: text(),
  zauberLiturgien: text("zauber_liturgien"),
  anzahl: text(),
  groessenkategorie: text(),
  typus: text(),
  beute: text(),
  kampfverhalten: text(),
  flucht: text(),
  schmerz: text(),
  sonderregeln: text(),
  anmerkung: text(),
});

export const kreaturangriff = detailTable("kreaturangriff", "kreatur_id", () => kreatur.id, {
  name: text().notNull(),
  at: integer(),
  pa: integer(),
  fk: integer(),
  lz: integer(),
  tp: text(),
  rw: text(),
  text: text().notNull(),
});

export const kreaturkunde = detailTable("kreaturkunde", "kreatur_id", () => kreatur.id, {
  talent: text().notNull(),
  qs: integer().notNull(),
  text: text().notNull(),
});

export const wurftabelle = pgTable("wurftabelle", {
  ...gameDataByUrl(),
  art: text({ enum: ["patzer", "kritisch"] }).notNull(),
});

export const wurfergebnis = detailTable("wurfergebnis", "wurftabelle_id", () => wurftabelle.id, {
  kategorie: text(),
  von: integer().notNull(),
  bis: integer().notNull(),
  name: text(),
  text: text().notNull(),
});
