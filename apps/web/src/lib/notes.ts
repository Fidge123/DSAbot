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

export type NoteDraft = Pick<WebNote, "name" | "value" | "access">;

export const ACCESS_LABELS: Record<NoteAccess, string> = { group: "Gruppe", public: "Öffentlich", private: "Privat" };

/** Tells apart notes with the same name. */
export function noteLabel({ name, ownerName }: WebNote): string {
  return `${name} (${ownerName === null ? "Gruppe" : `von ${ownerName}`})`;
}

export function isSame(a: NoteDraft | undefined, b: NoteDraft): boolean {
  return a?.name === b.name && a.value === b.value && a.access === b.access;
}
