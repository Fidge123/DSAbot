import type { NoteAccess } from "@dsabot/db";

export interface WebNote {
  name: string;
  value: number;
  access: NoteAccess;
  mayChange: boolean;
}

export const ACCESS_LABELS: Record<NoteAccess, string> = { group: "Gruppe", public: "Öffentlich", private: "Privat" };
