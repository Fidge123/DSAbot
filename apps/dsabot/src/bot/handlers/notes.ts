import type { Note } from "@dsabot/db";
import { formatNotes } from "@dsabot/rules";
import type { Handler, Request } from "../types.ts";

const NOTES = /^(notes|notizen)(?=\n?$)/iu;
const DELETE_NOTE = /^delete (note|notiz) (?<id>[\p{L}\p{N}_#]+)(?=\n?$)/iu;
const NOTE = /^(note|notiz):? ?(?<id>[\p{L}\p{N}_#]+) ?((?<op>(->|=)) ?(?<number>[+-]?[0-9]+))?(?=\n?$)/iu;

const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;

export class NoteOverflowError extends RangeError {
  override name = "NoteOverflowError";
}

export const NOTE_RANGE = `Eine Notiz kann nur Werte von ${INT64_MIN} bis ${INT64_MAX} speichern.`;

export async function changeNote(
  { author, server, context }: Request,
  key: string,
  value: bigint,
  { add }: { add: boolean },
): Promise<Note> {
  const existing = await context.store.getNote(key, server);
  const newValue = existing && add ? existing.value + value : value;
  if (newValue < INT64_MIN || newValue > INT64_MAX) throw new NoteOverflowError(`note value ${newValue} out of range`);
  const note: Note = { key, server, value: newValue, changedAt: context.now(), changedBy: author.tag };
  await context.store.putNote(note);
  return note;
}

export const notes: Handler = async (request) => {
  const { author, content, server, context } = request;
  const { store } = context;

  if (NOTES.test(content)) {
    const table = formatNotes(await store.listNotes(server), context.now());
    return table === null ? [`${author.mention} Es gibt keine Notizen.`] : [`${author.mention}\n\`\`\`${table}\`\`\``];
  }

  const remove = DELETE_NOTE.exec(content);
  if (remove) {
    const id = remove.groups?.id as string;
    const note = await store.getNote(id, server);
    if (!note) return [`${author.mention} Es gibt keine Notiz ${id}.`];
    await store.deleteNote(id, server);
    return [`${author.mention} ${note.key} war ${note.value} und wurde nun gelöscht.`];
  }

  const change = NOTE.exec(content);
  if (change) {
    const id = change.groups?.id as string;
    const number = change.groups?.number;
    if (number === undefined) {
      const note = await store.getNote(id, server);
      return [`${author.mention} ${note ? `${note.key} ist ${note.value}.` : `Es gibt keine Notiz ${id}.`}`];
    }
    try {
      const note = await changeNote(request, id, BigInt(number), { add: change.groups?.op !== "=" });
      return [`${author.mention} ${note.key} ist jetzt ${note.value}.`];
    } catch (error) {
      if (error instanceof NoteOverflowError) return [`${author.mention} ${NOTE_RANGE}`];
      throw error;
    }
  }
  return null;
};
