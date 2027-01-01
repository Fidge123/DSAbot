import type { NoteAccess } from "@dsabot/db";

export interface WebNote {
  name: string;
  /** Null for a group note. */
  owner: string | null;
  ownerName: string | null;
  value: number;
  access: NoteAccess;
  mayChange: boolean;
}

export type NoteDraft = Pick<WebNote, "name" | "value" | "access">;

export const ACCESS_LABELS: Record<NoteAccess, string> = { group: "Gruppe", public: "Öffentlich", private: "Privat" };
