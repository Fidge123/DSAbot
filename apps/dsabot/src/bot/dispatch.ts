import { channel, summon } from "./handlers/channel.ts";
import { checks } from "./handlers/checks.ts";
import { diceRoll } from "./handlers/diceRoll.ts";
import { hitZone } from "./handlers/hitZone.ts";
import { notes } from "./handlers/notes.ts";
import { stats } from "./handlers/statistics.ts";
import { wiki } from "./handlers/wiki.ts";
import { type DispatchContext, type Handler, type IncomingMessage, membersOnly, type Reply } from "./types.ts";

export class Dispatcher {
  readonly context: DispatchContext;
  private readonly handlers: Handler[] = [
    channel,
    membersOnly(checks()),
    membersOnly(notes),
    wiki,
    membersOnly(hitZone),
    membersOnly(stats),
    membersOnly(diceRoll),
  ];

  constructor(context: DispatchContext) {
    this.context = context;
  }

  async handle(message: IncomingMessage): Promise<Reply> {
    const { context } = this;
    if (message.fromSelf || message.serverId === null) return { send: [] };
    const server = message.serverId;
    const { author, content } = message;

    if (!(await context.store.isPermitted(message.channelId))) return { send: await summon(message, server, context) };
    if (message.addressed && content === "DIE" && (await context.isOwner(author)))
      return { send: ["I shall die."], die: true };
    if (content.toLowerCase() === "help") {
      return { send: [`${author.mention} Würfelhelfer: https://fidge123.github.io/DSAbot/`] };
    }

    const request = { author, content, addressed: message.addressed, channelId: message.channelId, server, context };
    for (const handler of this.handlers) {
      const answer = await handler(request);
      if (!answer) continue;
      for (const { rollType, rolls, sides } of answer.rolls ?? []) {
        await context.store.saveStatistic({ user: author.tag, rollType, rolls, sides, server, createdAt: context.now() });
      }
      return answer.actions ? { send: answer.send, actions: answer.actions } : { send: answer.send };
    }
    return { send: [] };
  }
}
