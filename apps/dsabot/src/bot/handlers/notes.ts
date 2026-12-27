import { formatNotes } from "../format.ts";
import { changeNote, NOTE_RANGE, NoteRangeError } from "../notes.ts";
import type { Handler } from "../types.ts";

const ID = String.raw`[\p{L}\p{N}_#]+`;
export const NOTE_ID = new RegExp(`^${ID}$`, "u");

const NOTES = /^(notes|notizen)(?=\n?$)/iu;
const DELETE_NOTE = new RegExp(String.raw`^delete (note|notiz) (?<id>${ID})(?=\n?$)`, "iu");
const NOTE = new RegExp(String.raw`^(note|notiz):? ?(?<id>${ID}) ?((?<op>(->|=)) ?(?<number>[+-]?[0-9]+))?(?=\n?$)`, "iu");

export const notes: Handler = async (request) => {
  const { author, content, server, context } = request;
  const { store } = context;

  if (NOTES.test(content)) {
    const table = formatNotes(await store.listNotes(server), context.now());
    return { send: [table === null ? `${author.mention} Es gibt keine Notizen.` : `${author.mention}\n\`\`\`${table}\`\`\``] };
  }

  const remove = DELETE_NOTE.exec(content);
  if (remove) {
    const id = remove.groups?.id as string;
    const note = await store.getNote(id, server);
    if (!note) return { send: [`${author.mention} Es gibt keine Notiz ${id}.`] };
    await store.deleteNote(id, server);
    return { send: [`${author.mention} ${note.key} war ${note.value} und wurde nun gelöscht.`] };
  }

  const change = NOTE.exec(content);
  if (change) {
    const id = change.groups?.id as string;
    const number = change.groups?.number;
    if (number === undefined) {
      const note = await store.getNote(id, server);
      const text = note ? `${note.key} ist ${note.value}.` : `Es gibt keine Notiz ${id}.`;
      return { send: [`${author.mention} ${text}`] };
    }
    try {
      const note = await changeNote(request, id, BigInt(number), { add: change.groups?.op !== "=" });
      return { send: [`${author.mention} ${note.key} ist jetzt ${note.value}.`] };
    } catch (error) {
      if (error instanceof NoteRangeError) return { send: [`${author.mention} ${NOTE_RANGE}`] };
      throw error;
    }
  }
  return null;
};
