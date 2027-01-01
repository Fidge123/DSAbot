import type { Note, Store } from "./model.ts";

/** Who may see and change a note: everyone, everyone and its owner, or only its owner. Admins may do both. */
export type NoteAccess = "group" | "public" | "private";

export interface NoteUser {
  id: string;
  tag: string;
  /** Asked only when needed, as it can take a request to Discord. */
  isAdmin?: () => Promise<boolean>;
}

const MAX_NOTE = 1_000_000n;
export const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

export function noteName(name: string): string {
  return name.trim().replace(/[^\p{L}\p{N}_#.]/gu, "_");
}

export function accessOf({ owner, isPrivate }: Pick<Note, "owner" | "isPrivate">): NoteAccess {
  if (owner === null) return "group";
  return isPrivate ? "private" : "public";
}

/** The owner is null for a group note. */
export async function mayChange(owner: string | null, user: NoteUser): Promise<boolean> {
  return owner === null || owner === user.id || ((await user.isAdmin?.()) ?? false);
}

export async function visibleNotes(notes: Note[], user: NoteUser): Promise<Note[]> {
  const visible = await Promise.all(notes.map(async ({ isPrivate, owner }) => !isPrivate || (await mayChange(owner, user))));
  return notes.filter((_, i) => visible[i]);
}

export type NoteChange = Pick<Note, "key" | "server" | "owner" | "ownerName" | "isPrivate" | "value">;

/** False if the value is out of range. Does not check who may change the note. */
export async function saveNote(store: Store, change: NoteChange, user: NoteUser, now: Date): Promise<boolean> {
  if (change.value < -MAX_NOTE || change.value > MAX_NOTE) return false;
  await store.putNote({ ...change, changedAt: now, changedBy: user.tag });
  return true;
}
