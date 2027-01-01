import { expect, test } from "vitest";
import { NEW, unsavedDrafts, type WebNote } from "../src/lib/notes.ts";

const note: WebNote = { id: 1, name: "Gold", ownerName: null, value: 5, access: "group", mayChange: true };

test("only drafts that would still change something are kept", () => {
  const notes = [note, { ...note, id: 2 }, { ...note, id: 3, mayChange: false }];
  const changed = { 1: { value: 6 }, [NEW]: { name: "LeP" } };
  expect(unsavedDrafts({ ...changed, 2: { value: 5 }, 3: { value: 6 }, 4: { value: 6 } }, notes)).toEqual(changed);
  expect(unsavedDrafts({ [NEW]: { access: "private" } }, notes)).toEqual({});
});
