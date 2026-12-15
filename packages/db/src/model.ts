export interface Channel {
  id: string;
  server: string;
  addedAt: Date;
  addedBy: string;
}

export interface Note {
  key: string;
  server: string;
  value: bigint;
  changedAt: Date;
  changedBy: string;
}

export interface StatisticRecord {
  user: string;
  rollType: string;
  rolls: number[];
  sides: number;
  server: string;
  createdAt: Date;
}

export interface StatisticRolls {
  sides: number;
  rolls: number[];
}

export interface Store {
  isPermitted(channelId: string): Promise<boolean>;
  addChannel(channel: Channel): Promise<void>;
  removeChannel(channelId: string): Promise<void>;
  getNote(key: string, server: string): Promise<Note | null>;
  putNote(note: Note): Promise<void>;
  deleteNote(key: string, server: string): Promise<void>;
  listNotes(server: string): Promise<Note[]>;
  saveStatistic(record: StatisticRecord): Promise<void>;
  statistics(server: string): Promise<StatisticRolls[]>;
}

export interface WikiHit {
  title: string;
  url: string;
  body: string;
  score: number;
}

export interface WikiSearch {
  find(term: string, inBody: boolean): Promise<WikiHit[]>;
}

export const STATISTICS_LIMIT = 2000;

/** Rows with an id up to the returned one are deleted before the next insert, or none if it is null. */
export function statisticsCutoff(rows: number, oldestId: number | null): number | null {
  const excess = rows - STATISTICS_LIMIT;
  return excess > 0 ? (oldestId ?? 0) + excess + 100 : null;
}
