import type { WikiSearch } from "@dsabot/db";
import { MemoryStore } from "@dsabot/db/memory";
import { Dispatcher } from "../src/bot/dispatch.ts";
import type { DispatchContext } from "../src/bot/types.ts";

const alrik = { id: "1", tag: "alrik", mention: "<@1>", isMember: true, isAdmin: false };
export const origin = { author: alrik, channelId: "4711", serverId: "1" };

export const NO_WIKI: WikiSearch = { find: async () => [], titles: async () => [], rollTable: async () => [] };

/** Listens in channel 4711 and rolls only tens, unless told otherwise. */
export async function testDispatcher(context: Partial<DispatchContext> = {}): Promise<Dispatcher> {
  const store = new MemoryStore();
  await store.addChannel({ id: "4711", server: "1", addedAt: new Date(), addedBy: "alrik" });
  return new Dispatcher({ store, wiki: NO_WIKI, rng: { int: () => 10 }, now: () => new Date(), ...context });
}
