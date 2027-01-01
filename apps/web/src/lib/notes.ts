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

/** Only what was changed, by the id of the note or NEW. */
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

/** The drafts that would still change something. */
export function unsavedDrafts(drafts: Drafts, notes: WebNote[]): Drafts {
  const isUnsaved = ([id, draft]: [string, Partial<NoteValues>]) => {
    if (id === NEW) return Boolean(draft.name);
    const note = notes.find((note) => String(note.id) === id);
    return note?.mayChange && !isSame({ ...note, ...draft }, note);
  };
  return Object.fromEntries(Object.entries(drafts).filter(isUnsaved));
}
