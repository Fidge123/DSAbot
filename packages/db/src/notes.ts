import type { Note, Store } from "./model.ts";

/** Who may see and change a note: everyone, everyone and its owner, or only its owner. Admins may do both. */
export type NoteAccess = "group" | "public" | "private";

export interface NoteUser {
  id: string;
  tag: string;
  isAdmin: boolean;
}

const MAX_NOTE = 1_000_000n;
export const MAX_NOTE_NAME = 100;
export const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

export function noteName(name: string): string {
  return name.trim().replace(/[^\p{L}\p{N}_#.]/gu, "_");
}

export function accessOf({ owner, isPrivate }: Pick<Note, "owner" | "isPrivate">): NoteAccess {
  if (owner === null) return "group";
  return isPrivate ? "private" : "public";
}

/** The owner is null for a group note. */
export function mayChange(owner: string | null, user: NoteUser): boolean {
  return owner === null || owner === user.id || user.isAdmin;
}

export function maySee({ owner, isPrivate }: Pick<Note, "owner" | "isPrivate">, user: NoteUser): boolean {
  return !isPrivate || mayChange(owner, user);
}

/** Null if the value is out of range. Does not check who may change the note. */
export async function saveNote(
  store: Store,
  note: Omit<Note, "id" | "changedAt" | "changedBy">,
  user: NoteUser,
  now: Date,
): Promise<Note | null> {
  if (note.value < -MAX_NOTE || note.value > MAX_NOTE) return null;
  const ownerName = note.owner === user.id ? user.tag : note.ownerName;
  return store.putNote({ ...note, ownerName, changedAt: now, changedBy: user.tag });
}
