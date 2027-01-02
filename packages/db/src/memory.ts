import type { CheckState } from "@dsabot/rules";
import type { Channel, LastCheck, Note, StatisticCount, StatisticRecord, Store } from "./model.ts";

export class MemoryStore implements Store {
  readonly channels = new Map<string, Channel>();
  readonly notes = new Map<number, Note>();
  private nextNoteId = 1;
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

  async getNote(id: number) {
    return this.notes.get(id) ?? null;
  }

  async findNote(key: string, server: string, owner: string | null) {
    return [...this.notes.values()].find((n) => n.key === key && n.server === server && n.owner === owner) ?? null;
  }

  async putNote(note: Omit<Note, "id">) {
    const id = (await this.findNote(note.key, note.server, note.owner))?.id ?? this.nextNoteId++;
    const saved = { ...note, id };
    this.notes.set(id, saved);
    return saved;
  }

  async deleteNote(id: number) {
    this.notes.delete(id);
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

  async getLastCheck(userId: string, server: string) {
    return this.lastChecks.get(JSON.stringify([userId, server])) ?? null;
  }

  async putLastCheck(userId: string, server: string, check: CheckState) {
    const message = (await this.getLastCheck(userId, server))?.message ?? null;
    this.lastChecks.set(JSON.stringify([userId, server]), { userId, server, check, message });
  }

  async setLastMessage(userId: string, server: string, message: LastCheck["message"]) {
    const last = await this.getLastCheck(userId, server);
    if (last) this.lastChecks.set(JSON.stringify([userId, server]), { ...last, message });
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
