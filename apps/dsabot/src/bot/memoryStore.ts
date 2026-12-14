import type { StatisticRow } from "@dsabot/rules";
import { type Note, STATISTICS_LIMIT, type StatisticRecord, type Store } from "./store.ts";

/** A Store in memory, for tests; orders keys by code point like SQLite's BINARY collation. */
export class MemoryStore implements Store {
  readonly channels = new Map<string, { id: string; server: string; addedAt: Date; addedBy: string }>();
  readonly notes = new Map<string, Note>();
  readonly statisticRows: (StatisticRecord & { id: number })[] = [];
  private nextId = 1;

  async isPermitted(channelId: string) {
    return this.channels.has(channelId);
  }

  async addChannel(channel: { id: string; server: string; addedAt: Date; addedBy: string }) {
    this.channels.set(channel.id, channel);
  }

  async removeChannel(channelId: string) {
    this.channels.delete(channelId);
  }

  async getNote(key: string, server: string) {
    return this.notes.get(JSON.stringify([key, server])) ?? null;
  }

  async putNote(note: Note) {
    this.notes.set(JSON.stringify([note.key, note.server]), { ...note });
  }

  async deleteNote(key: string, server: string) {
    this.notes.delete(JSON.stringify([key, server]));
  }

  async listNotes(server: string) {
    return [...this.notes.values()]
      .filter((note) => note.server === server)
      .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime() || compareCodePoints(a.key, b.key));
  }

  async saveStatistic(record: StatisticRecord) {
    const excess = this.statisticRows.length - STATISTICS_LIMIT;
    if (excess > 0) {
      const threshold = (this.statisticRows[0]?.id ?? 0) + excess + 100;
      this.statisticRows.splice(0, this.statisticRows.filter((row) => row.id <= threshold).length);
    }
    this.statisticRows.push({ ...record, id: this.nextId++ });
  }

  async statistics(server: string): Promise<StatisticRow[]> {
    return this.statisticRows.filter((row) => row.server === server);
  }
}

function compareCodePoints(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const diff = (x[i] as string).codePointAt(0)! - (y[i] as string).codePointAt(0)!;
    if (diff !== 0) return diff;
  }
  return x.length - y.length;
}
