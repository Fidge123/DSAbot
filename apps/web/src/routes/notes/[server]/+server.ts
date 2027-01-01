import {
  accessOf,
  mayChange,
  NOTE_RANGE,
  type Note,
  type NoteUser,
  noteName,
  PgStore,
  saveNote,
  visibleNotes,
} from "@dsabot/db";
import { error, json } from "@sveltejs/kit";
import type { WebNote } from "../../../lib/notes.ts";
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

async function toWeb({ key, value, owner, ownerName, isPrivate }: Note, user: NoteUser): Promise<WebNote> {
  const access = accessOf({ owner, isPrivate });
  return { name: key, owner, ownerName, value: Number(value), access, mayChange: await mayChange(owner, user) };
}

async function changeable({ store, user, server }: Awaited<ReturnType<typeof open>>, name: unknown, owner: unknown) {
  if (typeof name !== "string" || (owner !== null && typeof owner !== "string")) error(400, "Ungültige Notiz");
  const note = await store.getNote(name, server, owner);
  const allowed = await mayChange(owner, user);
  if (!note || (note.isPrivate && !allowed)) error(404, `Es gibt keine Notiz ${name}.`);
  if (!allowed) error(403, `Du darfst ${name} nicht ändern.`);
  return note;
}

export const GET: RequestHandler = async (event) => {
  const { store, user, server } = await open(event);
  const notes = await visibleNotes(await store.listNotes(server), user);
  return json(await Promise.all(notes.map((note) => toWeb(note, user))));
};

export const POST: RequestHandler = async (event) => {
  const { store, user, server } = await open(event);
  const { name, value, access } = await event.request.json();
  if (typeof name !== "string" || !Number.isInteger(value) || !["group", "public", "private"].includes(access)) {
    error(400, "Ungültige Notiz");
  }
  const key = noteName(name);
  if (!key || key.length > MAX_NAME) error(400, `Ein Name hat 1 bis ${MAX_NAME} Zeichen.`);
  const isGroup = access === "group";
  const owner = isGroup ? null : user.id;
  if (await store.getNote(key, server, owner))
    error(409, `${isGroup ? "Die Gruppe hat" : "Du hast"} schon eine Notiz ${key}.`);
  const note = {
    key,
    server,
    owner,
    ownerName: isGroup ? null : user.tag,
    isPrivate: access === "private",
    value: BigInt(value),
  };
  const now = new Date();
  if (!(await saveNote(store, note, user, now))) error(400, NOTE_RANGE);
  return json(await toWeb({ ...note, changedAt: now, changedBy: user.tag }, user));
};

/** Changes a note unless it has changed since the page loaded it. */
export const PUT: RequestHandler = async (event) => {
  const session = await open(event);
  const { name, owner, value, access, loaded } = await event.request.json();
  const note = await changeable(session, name, owner);
  const validAccess = owner === null ? access === "group" : access === "public" || access === "private";
  if (!Number.isInteger(value) || !validAccess) error(400, "Ungültige Notiz");
  if (Number(note.value) !== loaded?.value || accessOf(note) !== loaded?.access) {
    error(409, `${name} wurde inzwischen geändert, bitte neu laden.`);
  }
  const changed = { ...note, isPrivate: access === "private", value: BigInt(value) };
  if (!(await saveNote(session.store, changed, session.user, new Date()))) error(400, NOTE_RANGE);
  return json(await toWeb(changed, session.user));
};

export const DELETE: RequestHandler = async (event) => {
  const session = await open(event);
  const { name, owner } = await event.request.json();
  await changeable(session, name, owner);
  await session.store.deleteNote(name, session.server, owner);
  return new Response(null, { status: 204 });
};
