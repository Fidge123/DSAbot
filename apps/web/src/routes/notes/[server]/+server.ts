import {
  accessOf,
  MAX_NOTE_NAME,
  mayChange,
  maySee,
  NOTE_RANGE,
  type Note,
  type NoteUser,
  noteName,
  PgStore,
  saveNote,
} from "@dsabot/db";
import { error, json } from "@sveltejs/kit";
import type { WebNote } from "../../../lib/notes.ts";
import { database } from "../../../lib/server/env.ts";
import { memberOf } from "../../../lib/server/members.ts";
import type { RequestEvent, RequestHandler } from "./$types";

async function open({ locals: { session }, params: { server } }: RequestEvent) {
  if (!session) error(401, "Bitte neu anmelden");
  const user = await memberOf(session, server);
  if (!user) error(403, "Kein Zugriff auf die Notizen dieses Servers");
  return { store: new PgStore(database()), user, server };
}

function toWeb(note: Note, user: NoteUser): WebNote {
  const { id, key, ownerName, value, owner } = note;
  return { id, name: key, ownerName, value: Number(value), access: accessOf(note), mayChange: mayChange(owner, user) };
}

/** The note if the user may change it and nobody has since the page loaded it. */
async function changeable(
  { store, user, server }: Awaited<ReturnType<typeof open>>,
  { id, loaded }: { id: unknown; loaded?: Partial<WebNote> },
) {
  if (typeof id !== "number" || !Number.isInteger(id)) error(400, "Ungültige Notiz");
  const note = await store.getNote(id);
  if (note?.server !== server || !maySee(note, user)) error(404, "Diese Notiz gibt es nicht mehr, bitte neu laden.");
  if (!mayChange(note.owner, user)) error(403, `Du darfst ${note.key} nicht ändern.`);
  if (Number(note.value) !== loaded?.value || accessOf(note) !== loaded.access) {
    error(409, `${note.key} wurde inzwischen geändert. Bitte neu laden, deine Eingaben bleiben erhalten.`);
  }
  return note;
}

export const GET: RequestHandler = async (event) => {
  const { store, user, server } = await open(event);
  const notes = await store.listNotes(server);
  return json(notes.filter((note) => maySee(note, user)).map((note) => toWeb(note, user)));
};

export const POST: RequestHandler = async (event) => {
  const { store, user, server } = await open(event);
  const { name, value, access } = await event.request.json();
  if (typeof name !== "string" || !Number.isInteger(value) || !["group", "public", "private"].includes(access)) {
    error(400, "Ungültige Notiz");
  }
  const key = noteName(name);
  if (!key || key.length > MAX_NOTE_NAME) error(400, `Ein Name hat 1 bis ${MAX_NOTE_NAME} Zeichen.`);
  const owner = access === "group" ? null : user.id;
  if (await store.findNote(key, server, owner)) {
    error(409, `${owner === null ? "Die Gruppe hat" : "Du hast"} schon eine Notiz ${key}.`);
  }
  const note = { key, server, owner, ownerName: null, isPrivate: access === "private", value: BigInt(value) };
  const saved = await saveNote(store, note, user, new Date());
  return saved ? json(toWeb(saved, user)) : error(400, NOTE_RANGE);
};

export const PUT: RequestHandler = async (event) => {
  const session = await open(event);
  const { value, access, ...target } = await event.request.json();
  const note = await changeable(session, target);
  const validAccess = note.owner === null ? access === "group" : access === "public" || access === "private";
  if (!Number.isInteger(value) || !validAccess) error(400, "Ungültige Notiz");
  const change = { ...note, isPrivate: access === "private", value: BigInt(value) };
  const saved = await saveNote(session.store, change, session.user, new Date());
  return saved ? json(toWeb(saved, session.user)) : error(400, NOTE_RANGE);
};

export const DELETE: RequestHandler = async (event) => {
  const session = await open(event);
  const { id } = await changeable(session, await event.request.json());
  await session.store.deleteNote(id);
  return new Response(null, { status: 204 });
};
