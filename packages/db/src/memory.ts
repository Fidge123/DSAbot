import { type Channel, type Note, type StatisticCount, type StatisticRecord, type Store, statisticsCutoff } from "./model.ts";

export class MemoryStore implements Store {
  readonly channels = new Map<string, Channel>();
  readonly notes = new Map<string, Note>();
  readonly statisticRows: (StatisticRecord & { id: number })[] = [];
  private nextId = 1;

  async isPermitted(channelId: string) {
    return this.channels.has(channelId);
  }

  async addChannel(channel: Channel) {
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
    const cutoff = statisticsCutoff(this.statisticRows.length, this.statisticRows[0]?.id ?? null);
    if (cutoff !== null) this.statisticRows.splice(0, this.statisticRows.filter((row) => row.id <= cutoff).length);
    this.statisticRows.push({ ...record, id: this.nextId++ });
  }

  async statistics(server: string): Promise<StatisticCount[]> {
    const counts = new Map<string, StatisticCount>();
    for (const { sides, rolls } of this.statisticRows.filter((row) => row.server === server)) {
      for (const roll of rolls) {
        const key = `${sides}d${roll}`;
        const entry = counts.get(key) ?? { sides, roll, count: 0 };
        entry.count++;
        counts.set(key, entry);
      }
    }
    return [...counts.values()].sort((a, b) => a.sides - b.sides || a.roll - b.roll);
  }
}

function compareCodePoints(a: string, b: string): number {
  const x = [...a];
  const y = [...b];
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    const diff = (x[i]?.codePointAt(0) ?? 0) - (y[i]?.codePointAt(0) ?? 0);
    if (diff !== 0) return diff;
  }
  return x.length - y.length;
}
