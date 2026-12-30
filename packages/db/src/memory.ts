import type { Channel, Note, StatisticCount, StatisticRecord, Store } from "./model.ts";

export class MemoryStore implements Store {
  readonly channels = new Map<string, Channel>();
  readonly notes = new Map<string, Note>();
  readonly statisticRows: StatisticRecord[] = [];

  async isPermitted(channelId: string) {
    return this.channels.has(channelId);
  }

  async addChannel(channel: Channel) {
    this.channels.set(channel.id, channel);
  }

  async removeChannel(channelId: string) {
    this.channels.delete(channelId);
  }

  async usesCombatTables(channelId: string) {
    return this.channels.get(channelId)?.combatTables ?? false;
  }

  async setCombatTables(channelId: string, combatTables: boolean) {
    const channel = this.channels.get(channelId);
    if (channel) this.channels.set(channelId, { ...channel, combatTables });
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
      .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime() || (a.key < b.key ? -1 : 1));
  }

  async saveStatistic(record: StatisticRecord) {
    this.statisticRows.push(record);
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
