import type { DispatchContext, Handler, IncomingMessage } from "../types.ts";

export async function summon(message: IncomingMessage, server: string, context: DispatchContext): Promise<string[]> {
  if (!message.addressed || message.content !== "SUMMON") return [];
  await context.store.addChannel({ id: message.channelId, server, addedAt: context.now(), addedBy: message.author.tag });
  return ["I'm listening for rolls here!"];
}

export const channel: Handler = async ({ content, addressed, channelId, context }) => {
  if (!addressed) return null;
  if (content === "SUMMON") return { send: ["I am already listening"] };
  if (content === "BEGONE") {
    await context.store.removeChannel(channelId);
    return { send: ["I have left"] };
  }
  return null;
};
