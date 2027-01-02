import { expect, test } from "vitest";
import { NEW, unsavedDrafts, type WebNote } from "../src/lib/notes.ts";

const note: WebNote = { id: 1, name: "Gold", ownerName: null, value: 5, access: "group", mayChange: true };

test("only changes that differ from the saved notes are unsaved", () => {
  const notes = [note, { ...note, id: 2 }, { ...note, id: 3, mayChange: false }];
  const drafts = { 1: { value: 6, access: note.access }, 2: { value: 5 }, 3: { value: 6 }, 4: { value: 6 } };
  expect(unsavedDrafts({ ...drafts, [NEW]: { name: "LeP" } }, notes)).toEqual({ 1: { value: 6 }, [NEW]: { name: "LeP" } });
  expect(unsavedDrafts({ [NEW]: { value: 5 } }, notes)).toEqual({ [NEW]: { value: 5 } });
  expect(unsavedDrafts({ [NEW]: { access: "private" } }, notes)).toEqual({});
});
