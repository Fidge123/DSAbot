import type { CheckState } from "@dsabot/rules";
import { getTableName } from "drizzle-orm";
import type { PgColumn, PgColumnBuilderBase, PgTable } from "drizzle-orm/pg-core";
import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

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
    id: serial().primaryKey(),
    key: text().notNull(),
    value: bigint({ mode: "bigint" }).notNull(),
    server: text().notNull(),
    changedAt: utc("changed_at"),
    changedBy: text("changed_by").notNull(),
    /** The user who, besides admins, may change the note; null for a group note, which everyone may change. */
    owner: text(),
    ownerName: text("owner_name"),
    /** Only its owner and admins may see it. */
    isPrivate: boolean("is_private").notNull().default(false),
  },
  (table) => [unique("note_key_server_owner_unique").on(table.key, table.server, table.owner).nullsNotDistinct()],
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

export const schips = pgTable(
  "schips",
  {
    userId: text("user_id").notNull(),
    server: text().notNull(),
    value: integer().notNull(),
  },
  (table) => [primaryKey({ name: "schips_pkey", columns: [table.userId, table.server] })],
);

export const lastCheck = pgTable(
  "last_check",
  {
    userId: text("user_id").notNull(),
    server: text().notNull(),
    check: jsonb().$type<CheckState>().notNull(),
    /** The message whose buttons work, null if the check has none. */
    message: jsonb().$type<{ channelId: string; messageId: string }>(),
  },
  (table) => [primaryKey({ name: "last_check_pkey", columns: [table.userId, table.server] })],
);

export const webSession = pgTable("web_session", {
  id: text().primaryKey(),
  userId: text("user_id").notNull(),
  name: text().notNull(),
  avatar: text(),
  servers: jsonb().$type<{ id: string; name: string }[]>().notNull(),
  expiresAt: utc("expires_at"),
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

const wikiUrl = () =>
  text()
    .notNull()
    .references(() => regelwiki.url);

export const regelwikiVersion = pgTable(
  "regelwiki_version",
  {
    url: wikiUrl(),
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
    url: wikiUrl(),
    buch: text().notNull(),
    auflage: integer(),
    seite: text().notNull(),
  },
  (table) => [unique().on(table.url, table.buch, table.auflage, table.seite).nullsNotDistinct()],
);

export const eigenschaft = pgEnum("eigenschaft", ["MU", "KL", "IN", "CH", "FF", "GE", "KO", "KK"]);
export const steigerungsfaktor = pgEnum("steigerungsfaktor", ["A", "B", "C", "D", "E"]);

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
  kostenModifizierbar: boolean("kosten_modifizierbar"),
  anmerkung: text(),
};

const detailTable = <Name extends string, Columns extends Record<string, PgColumnBuilderBase>>(
  name: Name,
  parent: PgTable & { id: PgColumn },
  columns: Columns,
) =>
  pgTable(
    name,
    {
      eintragId: integer(`${getTableName(parent)}_id`)
        .notNull()
        .references(() => parent.id, { onDelete: "cascade" }),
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
    merkmal: text().array().notNull(),
    talent: text(),
    voraussetzungen: text(),
    reversalis: text(),
  },
  (table) => [unique().on(table.art, table.name)],
);

export const zaubererweiterung = detailTable("zaubererweiterung", zauber, extension);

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
  },
  (table) => [unique().on(table.art, table.name)],
);

export const liturgieerweiterung = detailTable("liturgieerweiterung", liturgie, extension);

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

const giftwerte = {
  kategorie: text(),
  stufe: integer(),
  stufeText: text("stufe_text"),
  art: text(),
  widerstand: text(),
  wirkung: text(),
  beginn: text(),
  dauer: text(),
  preis: text(),
  anmerkung: text(),
  ...rezept,
};

export const gift = pgTable("gift", { ...gameDataByName(), ...giftwerte });

export const rauschmittel = pgTable("rauschmittel", {
  ...gameDataByUrl(),
  ...giftwerte,
  einnahme: text(),
  nebenwirkung: text(),
  ueberdosierung: text(),
  legalitaet: text(),
  sucht: text(),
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
  preis: text(),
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

export const pflanzenzubereitung = pgTable("pflanzenzubereitung", {
  ...gameDataByUrl(),
  kategorie: text(),
  rezepttyp: text().array().notNull(),
  beschreibung: text(),
  zutaten: text(),
  hilfsmittel: text(),
  verarbeitungsschwierigkeit: integer(),
  zubereitung: text(),
  haltbarkeit: text(),
  wirkung: text(),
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
  traditionsgegenstand: text(),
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

export const ausruestung = pgTable("ausruestung", {
  ...gameDataByUrl(),
  kategorie: text(),
  beschreibung: text(),
  regel: text(),
  geeignetFuer: text("geeignet_fuer"),
  anmerkung: text(),
});

export const gegenstand = detailTable("gegenstand", ausruestung, {
  name: text().notNull(),
  gewicht: text(),
  strukturpunkte: text(),
  preis: text(),
  komplexitaet: text(),
});

export const artefakt = pgTable("artefakt", {
  ...gameDataByUrl(),
  kategorie: text(),
  beschreibung: text(),
  art: text(),
  tradition: text(),
  wirkung: text(),
  aktivierung: text(),
  aufbewahrungsort: text(),
  kosten: text(),
  preis: text(),
  ...abenteuerpunkte,
  anmerkung: text(),
});

export const buch = pgTable("buch", {
  ...gameDataByUrl(),
  alternativtitel: text(),
  art: text(),
  autor: text(),
  format: text(),
  seitenzahl: text(),
  erscheinungsdatum: text(),
  exemplare: text(),
  aufbewahrung: text(),
  verfuegbarkeit: text(),
  sprache: text(),
  inhaltsqualitaet: text(),
  legalitaet: text(),
  gewicht: text(),
  strukturpunkte: text(),
  preis: text(),
  komplexitaet: text(),
  beschreibung: text(),
  voraussetzungen: text(),
  regel: text(),
  besonderheiten: text(),
  anmerkung: text(),
});

export const material = pgTable("material", {
  ...gameDataByUrl(),
  kategorie: text(),
  verfuegbarkeit: text(),
  preis: text(),
  talent: text(),
  anmerkung: text(),
});

export const materialverwendung = detailTable("materialverwendung", material, {
  verwendung: text().notNull(),
  text: text().notNull(),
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

export const kreaturangriff = detailTable("kreaturangriff", kreatur, {
  name: text().notNull(),
  at: integer(),
  pa: integer(),
  fk: integer(),
  lz: integer(),
  tp: text(),
  rw: text(),
  text: text().notNull(),
});

export const kreaturkunde = detailTable("kreaturkunde", kreatur, {
  talent: text().notNull(),
  qs: integer().notNull(),
  text: text().notNull(),
});

export const wurftabelle = pgTable("wurftabelle", {
  ...gameDataByUrl(),
  art: text({ enum: ["patzer", "kritisch"] }).notNull(),
});

export const wurfergebnis = detailTable("wurfergebnis", wurftabelle, {
  kategorie: text(),
  von: integer().notNull(),
  bis: integer().notNull(),
  name: text(),
  text: text().notNull(),
});
