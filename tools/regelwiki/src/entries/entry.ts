import { schema } from "@dsabot/db";

export type Eigenschaft = (typeof schema.eigenschaft.enumValues)[number];

export type Erweiterung = Omit<typeof schema.zaubererweiterung.$inferInsert, "zauberId" | "nr">;
export type Angriff = Omit<typeof schema.kreaturangriff.$inferInsert, "kreaturId" | "nr">;
export type Kunde = Omit<typeof schema.kreaturkunde.$inferInsert, "kreaturId" | "nr">;
export type Wurfergebnis = Omit<typeof schema.wurfergebnis.$inferInsert, "wurftabelleId" | "nr">;

export const TABLES = {
  zauber: schema.zauber,
  liturgie: schema.liturgie,
  talent: schema.talent,
  kampftechnik: schema.kampftechnik,
  gift: schema.gift,
  krankheit: schema.krankheit,
  elixier: schema.elixier,
  pflanze: schema.pflanze,
  waffe: schema.waffe,
  ruestung: schema.ruestung,
  sonderfertigkeit: schema.sonderfertigkeit,
  vorteil: schema.vorteil,
  kreatur: schema.kreatur,
  wurftabelle: schema.wurftabelle,
};

interface Parts {
  zauber: { erweiterungen: Erweiterung[] };
  liturgie: { erweiterungen: Erweiterung[] };
  kreatur: { angriffe: Angriff[]; kunde: Kunde[] };
  wurftabelle: { ergebnisse: Wurfergebnis[] };
}

type Table = keyof typeof TABLES;
type Values<Name extends Table> = Required<Omit<(typeof TABLES)[Name]["$inferInsert"], "id" | "url" | "name" | "nameEn">>;

export type EntryOf<Name extends Table> = {
  [Key in Name]: { table: Key; values: Values<Key> } & (Key extends keyof Parts ? Parts[Key] : unknown);
}[Name];
export type Entry = EntryOf<Table>;
