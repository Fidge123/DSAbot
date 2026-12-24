import { schema } from "@dsabot/db";

export type Eigenschaft = (typeof schema.eigenschaft.enumValues)[number];

export type Erweiterung = Omit<typeof schema.zaubererweiterung.$inferInsert, "eintragId" | "nr">;
export type Angriff = Omit<typeof schema.kreaturangriff.$inferInsert, "eintragId" | "nr">;
export type Kunde = Omit<typeof schema.kreaturkunde.$inferInsert, "eintragId" | "nr">;
export type Gegenstand = Omit<typeof schema.gegenstand.$inferInsert, "eintragId" | "nr">;
export type Materialverwendung = Omit<typeof schema.materialverwendung.$inferInsert, "eintragId" | "nr">;
export type Wurfergebnis = Omit<typeof schema.wurfergebnis.$inferInsert, "eintragId" | "nr">;

export const TABLES = {
  zauber: schema.zauber,
  liturgie: schema.liturgie,
  talent: schema.talent,
  kampftechnik: schema.kampftechnik,
  gift: schema.gift,
  rauschmittel: schema.rauschmittel,
  krankheit: schema.krankheit,
  elixier: schema.elixier,
  pflanze: schema.pflanze,
  pflanzenzubereitung: schema.pflanzenzubereitung,
  waffe: schema.waffe,
  ruestung: schema.ruestung,
  ausruestung: schema.ausruestung,
  artefakt: schema.artefakt,
  buch: schema.buch,
  material: schema.material,
  sonderfertigkeit: schema.sonderfertigkeit,
  vorteil: schema.vorteil,
  kreatur: schema.kreatur,
  wurftabelle: schema.wurftabelle,
};

interface Parts {
  zauber: { erweiterungen: Erweiterung[] };
  liturgie: { erweiterungen: Erweiterung[] };
  kreatur: { angriffe: Angriff[]; kunde: Kunde[] };
  ausruestung: { gegenstaende: Gegenstand[] };
  material: { verwendungen: Materialverwendung[] };
  wurftabelle: { ergebnisse: Wurfergebnis[] };
}

type Table = keyof typeof TABLES;
type Values<Name extends Table> = Required<Omit<(typeof TABLES)[Name]["$inferInsert"], "id" | "url" | "name" | "nameEn">>;

export type EntryOf<Name extends Table> = {
  [Key in Name]: { table: Key; values: Values<Key> } & (Key extends keyof Parts ? Parts[Key] : unknown);
}[Name];
export type Entry = EntryOf<Table>;
