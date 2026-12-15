import type { DispatchContext, Handler, IncomingMessage } from "../types.ts";

/** Starts listening in a channel the bot does not listen in yet. */
export async function summon(message: IncomingMessage, server: string, context: DispatchContext): Promise<string[]> {
  if (message.content !== "SUMMON") return [];
  await context.store.addChannel({ id: message.channelId, server, addedAt: context.now(), addedBy: message.author.tag });
  return ["I'm listening for rolls here!"];
}

export const channel: Handler = async ({ message, content, context }) => {
  if (content === "SUMMON") return ["I am already listening"];
  if (content === "BEGONE") {
    await context.store.removeChannel(message.channelId);
    return ["I have left"];
  }
  return null;
};
