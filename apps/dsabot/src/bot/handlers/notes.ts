import type { NoteCommand } from "../command.ts";
import { formatNotes } from "../format.ts";
import { changeNote, NOTE_RANGE } from "../notes.ts";
import type { Answer, Request } from "../types.ts";

export async function notes(command: NoteCommand, request: Request): Promise<Answer> {
  const { author, server, context } = request;
  const { store } = context;
  const say = (text: string): Answer => ({ send: [`${author.mention} ${text}`] });

  if (command.kind === "notes") {
    const table = formatNotes(await store.listNotes(server), context.now());
    return table === null ? say("Es gibt keine Notizen.") : { send: [`${author.mention}\n\`\`\`${table}\`\`\``] };
  }

  const { name } = command;
  if (command.kind === "setNote") {
    const changed = await changeNote(request, command);
    return say(changed ? `${name} ist jetzt ${changed.value}.` : NOTE_RANGE);
  }

  const note = await store.getNote(name, server);
  if (!note) return say(`Es gibt keine Notiz ${name}.`);
  if (command.kind === "note") return say(`${name} ist ${note.value}.`);
  await store.deleteNote(name, server);
  return say(`${name} war ${note.value} und wurde nun gelöscht.`);
}
