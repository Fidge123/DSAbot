import type { Note } from "@dsabot/db";
import type { Request } from "./types.ts";

export const MAX_NOTE = 1_000_000n;

export class NoteRangeError extends RangeError {
  override name = "NoteRangeError";
}

export const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

export async function changeNote(
  { author, server, context }: Request,
  key: string,
  value: bigint,
  { add }: { add: boolean },
): Promise<Note> {
  const existing = await context.store.getNote(key, server);
  const newValue = existing && add ? existing.value + value : value;
  if (newValue < -MAX_NOTE || newValue > MAX_NOTE) throw new NoteRangeError(`note value ${newValue} out of range`);
  const note: Note = { key, server, value: newValue, changedAt: context.now(), changedBy: author.tag };
  await context.store.putNote(note);
  return note;
}
