import type { schema } from "@dsabot/db";

export type Eigenschaft = (typeof schema.eigenschaft.enumValues)[number];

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

export type EntryOf<Table extends Entry["table"]> = Extract<Entry, { table: Table }>;
