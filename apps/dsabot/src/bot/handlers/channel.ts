import type { DispatchContext } from "../types.ts";

interface Place {
  channelId: string;
  server: string;
  userTag: string;
}

export async function summon({ channelId, server, userTag }: Place, { store, now }: DispatchContext): Promise<string> {
  if (await store.isPermitted(channelId)) return "I am already listening";
  await store.addChannel({ id: channelId, server, addedAt: now(), addedBy: userTag });
  return "I'm listening for rolls here!";
}

export async function begone(channelId: string, { store }: DispatchContext): Promise<string> {
  await store.removeChannel(channelId);
  return "I have left";
}
