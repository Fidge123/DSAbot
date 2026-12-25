import { schema } from "@dsabot/db";

export type Eigenschaft = (typeof schema.eigenschaft.enumValues)[number];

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

interface Details {
  zauber: "zaubererweiterung";
  liturgie: "liturgieerweiterung";
  kreatur: "kreaturangriff" | "kreaturkunde";
  ausruestung: "gegenstand";
  material: "materialverwendung";
  wurftabelle: "wurfergebnis";
}

export type DetailTable = Details[keyof Details];
export type Detail<Name extends DetailTable> = Required<Omit<(typeof schema)[Name]["$inferInsert"], "eintragId" | "nr">>;

type Table = keyof typeof TABLES;
type Values<Name extends Table> = Required<Omit<(typeof TABLES)[Name]["$inferInsert"], "id" | "url" | "name" | "nameEn">>;

export type EntryOf<Name extends Table> = {
  [Key in Name]: { table: Key; values: Values<Key> } & (Key extends keyof Details
    ? { [Name in Details[Key]]: Detail<Name>[] }
    : unknown);
}[Name];
export type Entry = EntryOf<Table>;
