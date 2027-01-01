import type { CheckState } from "@dsabot/rules";
import type { Channel, LastCheck, Note, StatisticCount, StatisticRecord, Store } from "./model.ts";

export class MemoryStore implements Store {
  readonly channels = new Map<string, Channel>();
  readonly notes = new Map<string, Note>();
  readonly schips = new Map<string, number>();
  readonly lastChecks = new Map<string, LastCheck>();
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

  async getNote(key: string, server: string, owner: string | null) {
    return this.notes.get(JSON.stringify([key, server, owner])) ?? null;
  }

  async putNote(note: Note) {
    this.notes.set(JSON.stringify([note.key, note.server, note.owner]), { ...note });
  }

  async deleteNote(key: string, server: string, owner: string | null) {
    this.notes.delete(JSON.stringify([key, server, owner]));
  }

  async listNotes(server: string) {
    return [...this.notes.values()]
      .filter((note) => note.server === server)
      .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime() || (a.key < b.key ? -1 : 1));
  }

  async getSchips(userId: string, server: string) {
    return this.schips.get(JSON.stringify([userId, server])) ?? null;
  }

  async setSchips(userId: string, server: string, value: number) {
    this.schips.set(JSON.stringify([userId, server]), value);
  }

  async getLastCheck(userId: string) {
    return this.lastChecks.get(userId) ?? null;
  }

  async putLastCheck(userId: string, check: CheckState) {
    this.lastChecks.set(userId, { userId, check, message: this.lastChecks.get(userId)?.message ?? null });
  }

  async setLastMessage(userId: string, message: LastCheck["message"]) {
    const last = this.lastChecks.get(userId);
    if (last) this.lastChecks.set(userId, { ...last, message });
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
