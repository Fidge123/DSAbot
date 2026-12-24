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

const gameData = {
  id: serial().primaryKey(),
  url: text()
    .notNull()
    .references(() => regelwiki.url),
  name: text().notNull(),
};

// A function, because Drizzle keeps the name of the unique constraint in the column object, so tables cannot share it.
const gameDataByUrl = () => ({
  ...gameData,
  url: text()
    .notNull()
    .unique()
    .references(() => regelwiki.url),
});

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

const extension = {
  nr: integer().notNull(),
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

export const zaubererweiterung = pgTable(
  "zaubererweiterung",
  {
    zauberId: integer("zauber_id")
      .notNull()
      .references(() => zauber.id, { onDelete: "cascade" }),
    ...extension,
  },
  (table) => [primaryKey({ columns: [table.zauberId, table.nr] })],
);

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

export const liturgieerweiterung = pgTable(
  "liturgieerweiterung",
  {
    liturgieId: integer("liturgie_id")
      .notNull()
      .references(() => liturgie.id, { onDelete: "cascade" }),
    ...extension,
  },
  (table) => [primaryKey({ columns: [table.liturgieId, table.nr] })],
);

export const talent = pgTable("talent", {
  ...gameData,
  nameEn: text("name_en"),
  name: text().notNull().unique(),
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
  ...gameData,
  nameEn: text("name_en"),
  name: text().notNull().unique(),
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
  ...gameData,
  name: text().notNull().unique(),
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
  ...gameData,
  name: text().notNull().unique(),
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
  ...gameData,
  name: text().notNull().unique(),
  wirkung: text(),
  kosten: text(),
  ...rezept,
  qualitaetsstufen: text().array(),
});

export const pflanze = pgTable("pflanze", {
  ...gameData,
  name: text().notNull().unique(),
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

export const kreaturangriff = pgTable(
  "kreaturangriff",
  {
    kreaturId: integer("kreatur_id")
      .notNull()
      .references(() => kreatur.id, { onDelete: "cascade" }),
    nr: integer().notNull(),
    name: text().notNull(),
    at: integer(),
    pa: integer(),
    fk: integer(),
    lz: integer(),
    tp: text(),
    rw: text(),
    text: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.kreaturId, table.nr] })],
);

export const kreaturkunde = pgTable(
  "kreaturkunde",
  {
    kreaturId: integer("kreatur_id")
      .notNull()
      .references(() => kreatur.id, { onDelete: "cascade" }),
    nr: integer().notNull(),
    talent: text().notNull(),
    qs: integer().notNull(),
    text: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.kreaturId, table.nr] })],
);

export const wurftabelle = pgTable("wurftabelle", {
  ...gameDataByUrl(),
  art: text({ enum: ["patzer", "kritisch"] }).notNull(),
});

export const wurfergebnis = pgTable(
  "wurfergebnis",
  {
    wurftabelleId: integer("wurftabelle_id")
      .notNull()
      .references(() => wurftabelle.id, { onDelete: "cascade" }),
    nr: integer().notNull(),
    kategorie: text(),
    von: integer().notNull(),
    bis: integer().notNull(),
    name: text(),
    text: text().notNull(),
  },
  (table) => [primaryKey({ columns: [table.wurftabelleId, table.nr] })],
);
