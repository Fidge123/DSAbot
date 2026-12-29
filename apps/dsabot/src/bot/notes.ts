import type { Note } from "@dsabot/db";
import type { Request } from "./types.ts";

const MAX_NOTE = 1_000_000n;

export const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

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
