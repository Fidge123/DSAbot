import type { CheckState } from "@dsabot/rules";
import type { channel, lastCheck, note, statistic, wurfergebnis } from "./schema.ts";

export type Channel = typeof channel.$inferSelect;
export type Note = typeof note.$inferSelect;
export type LastCheck = typeof lastCheck.$inferSelect;
export type StatisticRecord = Omit<typeof statistic.$inferInsert, "id">;

export interface Store {
  isPermitted(channelId: string): Promise<boolean>;
  addChannel(channel: Channel): Promise<void>;
  removeChannel(channelId: string): Promise<void>;
  /** The owner is null for a group note. */
  getNote(key: string, server: string, owner: string | null): Promise<Note | null>;
  putNote(note: Note): Promise<void>;
  deleteNote(key: string, server: string, owner: string | null): Promise<void>;
  listNotes(server: string): Promise<Note[]>;
  /** Null if they were never set or spent. */
  getSchips(userId: string, server: string): Promise<number | null>;
  setSchips(userId: string, server: string, value: number): Promise<void>;
  getLastCheck(userId: string): Promise<LastCheck | null>;
  /** Keeps the message of the previous check until setLastMessage. */
  putLastCheck(userId: string, check: CheckState): Promise<void>;
  setLastMessage(userId: string, message: LastCheck["message"]): Promise<void>;
  saveStatistic(record: StatisticRecord): Promise<void>;
  statistics(server: string): Promise<StatisticCount[]>;
}

export type StatisticCount = { sides: number; roll: number; count: number };

export interface WikiHit {
  title: string;
  url: string;
  body: string;
  score: number;
}

export type RollTableRow = Pick<typeof wurfergebnis.$inferSelect, "kategorie" | "von" | "bis" | "name" | "text">;

export interface WikiSearch {
  find(term: string, inBody: boolean): Promise<WikiHit[]>;
  /** Titles with the term in them, those that start with it first. */
  titles(term: string): Promise<string[]>;
  /** The results in the order of the page, none if the page has no table. */
  rollTable(url: string): Promise<RollTableRow[]>;
}
