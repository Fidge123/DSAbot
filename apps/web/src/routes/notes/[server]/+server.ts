import { accessOf, changeNote, mayChange, type Note, type NoteUser, noteName, PgStore, visibleNotes } from "@dsabot/db";
import { error, json } from "@sveltejs/kit";
import { ACCESS_LABELS, type WebNote } from "../../../lib/notes.ts";
import { database } from "../../../lib/server/env.ts";
import { memberOf } from "../../../lib/server/members.ts";
import type { RequestEvent, RequestHandler } from "./$types";

const MAX_NAME = 100;

async function open({ locals: { session }, params: { server } }: RequestEvent) {
  if (!session) error(401, "Bitte neu anmelden");
  const user = await memberOf(session, server);
  if (!user) error(403, "Kein Zugriff auf die Notizen dieses Servers");
  return { store: new PgStore(database()), user, server };
}

async function toWeb(note: Note, user: NoteUser): Promise<WebNote> {
  return { name: note.key, value: Number(note.value), access: accessOf(note), mayChange: await mayChange(note, user) };
}

async function checkMayChange(note: Note | null, name: string, user: NoteUser): Promise<void> {
  const allowed = note && (await mayChange(note, user));
  if (!note || (note.isPrivate && !allowed)) error(404, `Es gibt keine Notiz ${name}.`);
  if (!allowed) error(403, `Du darfst ${name} nicht ändern.`);
}

async function save(event: RequestEvent, isNew: boolean): Promise<Response> {
  const { store, user, server } = await open(event);
  const { name: given, value, access } = await event.request.json();
  if (typeof given !== "string" || !Number.isInteger(value) || !Object.hasOwn(ACCESS_LABELS, access)) {
    error(400, "Ungültige Notiz");
  }
  const name = isNew ? noteName(given) : given;
  if (!name || name.length > MAX_NAME) error(400, `Ein Name hat 1 bis ${MAX_NAME} Zeichen.`);
  const existing = await store.getNote(name, server);
  if (!isNew) await checkMayChange(existing, name, user);
  else if (existing) error(409, `Der Name ${name} ist schon vergeben.`);
  const change = { name, value: BigInt(value), add: false, access };
  const note = await changeNote(store, change, { user, server, now: new Date() });
  if (!note) error(400, "Der Wert ist zu groß oder zu klein.");
  return json(await toWeb(note, user));
}

export const GET: RequestHandler = async (event) => {
  const { store, user, server } = await open(event);
  const notes = await visibleNotes(await store.listNotes(server), user);
  return json(await Promise.all(notes.map((note) => toWeb(note, user))));
};

export const POST: RequestHandler = (event) => save(event, true);

export const PUT: RequestHandler = (event) => save(event, false);

export const DELETE: RequestHandler = async (event) => {
  const { store, user, server } = await open(event);
  const { name } = await event.request.json();
  if (typeof name !== "string") error(400, "Ungültige Notiz");
  await checkMayChange(await store.getNote(name, server), name, user);
  await store.deleteNote(name, server);
  return new Response(null, { status: 204 });
};
