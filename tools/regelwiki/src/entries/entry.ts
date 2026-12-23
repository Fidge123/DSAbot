import type { schema } from "@dsabot/db";

export type Eigenschaft = (typeof schema.eigenschaft.enumValues)[number];

export type Erweiterung = Omit<typeof schema.zaubererweiterung.$inferInsert, "zauberId" | "nr">;
export type Angriff = Omit<typeof schema.kreaturangriff.$inferInsert, "kreaturId" | "nr">;
export type Kunde = Omit<typeof schema.kreaturkunde.$inferInsert, "kreaturId" | "nr">;
export type Wurfergebnis = Omit<typeof schema.wurfergebnis.$inferInsert, "wurftabelleId" | "nr">;

type Values<Table extends { $inferInsert: object }> = Required<Omit<Table["$inferInsert"], "id" | "nameEn">>;

export type Entry =
  | { table: "zauber"; values: Values<typeof schema.zauber>; erweiterungen: Erweiterung[] }
  | { table: "liturgie"; values: Values<typeof schema.liturgie>; erweiterungen: Erweiterung[] }
  | { table: "talent"; values: Values<typeof schema.talent> }
  | { table: "kampftechnik"; values: Values<typeof schema.kampftechnik> }
  | { table: "gift"; values: Values<typeof schema.gift> }
  | { table: "krankheit"; values: Values<typeof schema.krankheit> }
  | { table: "elixier"; values: Values<typeof schema.elixier> }
  | { table: "pflanze"; values: Values<typeof schema.pflanze> }
  | { table: "waffe"; values: Values<typeof schema.waffe> }
  | { table: "sonderfertigkeit"; values: Values<typeof schema.sonderfertigkeit> }
  | { table: "vorteil"; values: Values<typeof schema.vorteil> }
  | { table: "ruestung"; values: Values<typeof schema.ruestung> }
  | { table: "kreatur"; values: Values<typeof schema.kreatur>; angriffe: Angriff[]; kunde: Kunde[] }
  | { table: "wurftabelle"; values: Values<typeof schema.wurftabelle>; ergebnisse: Wurfergebnis[] };

export type EntryOf<Table extends Entry["table"]> = Extract<Entry, { table: Table }>;
