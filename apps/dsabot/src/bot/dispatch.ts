import type { Command } from "./command.ts";
import { checks } from "./handlers/checks.ts";
import { hitZone } from "./handlers/hitZone.ts";
import { notes } from "./handlers/notes.ts";
import { roll } from "./handlers/roll.ts";
import { schips } from "./handlers/schips.ts";
import { stats } from "./handlers/statistics.ts";
import { wiki } from "./handlers/wiki.ts";
import { parseText } from "./parseText.ts";
import type { Answer, DispatchContext, Origin, Request } from "./types.ts";

export const NOT_UNDERSTOOD = "Das habe ich nicht verstanden.";

export class Dispatcher {
  readonly context: DispatchContext;

  constructor(context: DispatchContext) {
    this.context = context;
  }

  async handle(content: string, origin: Origin): Promise<Answer> {
    const answer = await this.run(parseText(content), origin);
    return answer.unclear ? { send: [] } : answer;
  }

  /** Null is a command that makes no sense. */
  async run(command: Command | null, { author, channelId, serverId, canWhisper = false }: Origin): Promise<Answer> {
    const { context } = this;
    if (serverId === null || !(await context.store.isPermitted(channelId))) return { send: [] };
    if (!author.isMember && command?.kind !== "help" && command?.kind !== "wiki") return { send: [] };
    const answer = (command && (await this.answer(command, { author, server: serverId, canWhisper, context }))) ?? {
      send: [`${author.mention} ${NOT_UNDERSTOOD}`],
      unclear: true,
    };
    for (const { rollType, rolls, sides } of answer.rolls ?? []) {
      await context.store.saveStatistic({
        user: author.tag,
        rollType,
        rolls,
        sides,
        server: serverId,
        createdAt: context.now(),
      });
    }
    return answer;
  }

  private async answer(command: Command, request: Request): Promise<Answer | null> {
    switch (command.kind) {
      case "help":
        return { send: [`${request.author.mention} Würfelhelfer: https://dsa.flori-richter.de/`] };
      case "wiki":
        return wiki(command.term, request);
      case "hitZone":
        return hitZone(command.size, command.category, request);
      case "stats":
        return stats(request);
      case "roll":
        return roll(command.text, request);
      case "schipsLeft":
        return schips(command, request);
      case "showNotes":
      case "setNote":
      case "deleteNote":
      case "unpickedNote":
        return notes(command, request);
      default:
        return checks(command, request);
    }
  }
}
