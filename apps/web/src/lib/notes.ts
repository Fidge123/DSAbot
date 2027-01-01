import type { NoteAccess } from "@dsabot/db";

export interface WebNote {
  id: number;
  name: string;
  /** Null for a group note. */
  ownerName: string | null;
  value: number;
  access: NoteAccess;
  mayChange: boolean;
}

export type NoteValues = Pick<WebNote, "name" | "value" | "access">;

/** What was changed, by the id of the note or NEW. */
export type Drafts = Record<string, Partial<NoteValues>>;
export const NEW = "new";

export const ACCESS_LABELS: Record<NoteAccess, string> = { group: "Gruppe", public: "Öffentlich", private: "Privat" };

/** Tells apart notes with the same name. */
export function noteLabel({ name, ownerName }: WebNote): string {
  return `${name} (${ownerName === null ? "Gruppe" : `von ${ownerName}`})`;
}

export function isSame(a: NoteValues, b: NoteValues): boolean {
  return a.name === b.name && a.value === b.value && a.access === b.access;
}

/** The changes in the drafts that differ from what is saved. */
export function unsavedDrafts(drafts: Drafts, notes: WebNote[]): Drafts {
  const unsaved: Drafts = {};
  if (drafts[NEW]?.name || drafts[NEW]?.value) unsaved[NEW] = drafts[NEW];
  for (const note of notes.filter(({ mayChange }) => mayChange)) {
    const changes = Object.entries(drafts[note.id] ?? {}).filter(
      ([field, value]) => note[field as keyof NoteValues] !== value,
    );
    if (changes.length > 0) unsaved[note.id] = Object.fromEntries(changes);
  }
  return unsaved;
}
