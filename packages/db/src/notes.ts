import type { Note, Store } from "./model.ts";

/** Who may see and change a note: everyone, everyone and its owner, or only its owner. Admins may do both. */
export type NoteAccess = "group" | "public" | "private";

export interface NoteUser {
  id: string;
  tag: string;
  /** Asked only when needed, as it can take a request to Discord. */
  isAdmin?: () => Promise<boolean>;
}

export interface NoteChange {
  name: string;
  value: bigint;
  /** Adds the value to that of an existing note. */
  add: boolean;
  /** Leaves an existing note as it is and makes a new one a group note if undefined. */
  access?: NoteAccess | undefined;
}

export const MAX_NOTE = 1_000_000n;

export function noteName(name: string): string {
  return name.trim().replace(/[^\p{L}\p{N}_#.]/gu, "_");
}

export function accessOf({ owner, isPrivate }: Pick<Note, "owner" | "isPrivate">): NoteAccess {
  if (owner === null) return "group";
  return isPrivate ? "private" : "public";
}

export async function mayChange({ owner }: Pick<Note, "owner">, user: NoteUser): Promise<boolean> {
  return owner === null || owner === user.id || ((await user.isAdmin?.()) ?? false);
}

export async function visibleNotes(notes: Note[], user: NoteUser): Promise<Note[]> {
  const visible = await Promise.all(notes.map(async (note) => !note.isPrivate || (await mayChange(note, user))));
  return notes.filter((_, i) => visible[i]);
}

/** The changed note, or null if the value would leave the range. Does not check who may change it. */
export async function changeNote(
  store: Store,
  { name: key, value, add, access }: NoteChange,
  { user, server, now }: { user: NoteUser; server: string; now: Date },
): Promise<Note | null> {
  const existing = await store.getNote(key, server);
  const newValue = existing && add ? existing.value + value : value;
  if (newValue < -MAX_NOTE || newValue > MAX_NOTE) return null;
  const newAccess = access ?? (existing ? accessOf(existing) : "group");
  const note: Note = {
    key,
    server,
    value: newValue,
    changedAt: now,
    changedBy: user.tag,
    owner: newAccess === "group" ? null : (existing?.owner ?? user.id),
    isPrivate: newAccess === "private",
  };
  await store.putNote(note);
  return note;
}
