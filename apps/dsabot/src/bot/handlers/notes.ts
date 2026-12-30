import type { Note } from "@dsabot/db";
import type { NoteCommand } from "../command.ts";
import { formatNotes } from "../format.ts";
import type { Answer, Request } from "../types.ts";

const MAX_NOTE = 1_000_000n;
const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

/** The changed note, or null if the value would leave the range. */
export async function changeNote(
  { author, server, context }: Request,
  { name: key, value, add }: { name: string; value: bigint; add: boolean },
): Promise<Note | null> {
  const existing = await context.store.getNote(key, server);
  const newValue = existing && add ? existing.value + value : value;
  if (newValue < -MAX_NOTE || newValue > MAX_NOTE) return null;
  const note: Note = { key, server, value: newValue, changedAt: context.now(), changedBy: author.tag };
  await context.store.putNote(note);
  return note;
}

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
