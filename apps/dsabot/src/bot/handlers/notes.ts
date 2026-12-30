import type { Note } from "@dsabot/db";
import type { NoteAccess, NoteCommand } from "../command.ts";
import { formatNotes } from "../format.ts";
import type { Answer, Author, Request } from "../types.ts";

const MAX_NOTE = 1_000_000n;
const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

type Ownership = Pick<Note, "owner" | "isPrivate">;

async function mayChange({ owner }: Ownership, author: Author): Promise<boolean> {
  return owner === null || owner === author.id || ((await author.isAdmin?.()) ?? false);
}

export async function visibleNotes(notes: Note[], author: Author): Promise<Note[]> {
  const visible = await Promise.all(notes.map(async (note) => !note.isPrivate || (await mayChange(note, author))));
  return notes.filter((_, i) => visible[i]);
}

function ownership(existing: Note | null, access: NoteAccess | undefined, author: Author): Ownership {
  if (access === "group") return { owner: null, isPrivate: false };
  if (access) return { owner: existing?.owner ?? author.id, isPrivate: access === "private" };
  return { owner: existing?.owner ?? null, isPrivate: existing?.isPrivate ?? false };
}

/** The changed note, or null if the value would leave the range. Does not check who may change it. */
export async function changeNote(
  { author, server, context }: Request,
  { name: key, value, add, access }: { name: string; value: bigint; add: boolean; access?: NoteAccess | undefined },
): Promise<Note | null> {
  const existing = await context.store.getNote(key, server);
  const newValue = existing && add ? existing.value + value : value;
  if (newValue < -MAX_NOTE || newValue > MAX_NOTE) return null;
  const note: Note = {
    key,
    server,
    value: newValue,
    changedAt: context.now(),
    changedBy: author.tag,
    ...ownership(existing, access, author),
  };
  await context.store.putNote(note);
  return note;
}

async function listNotes({ author, server, canWhisper, context }: Request): Promise<Answer> {
  const all = await context.store.listNotes(server);
  const table = (title: string, notes: Note[]) =>
    notes.length > 0 ? `${title}\n\`\`\`${formatNotes(notes, context.now())}\`\`\`` : "";
  const shared = [
    table(
      "",
      all.filter(({ owner }) => owner === null),
    ),
    table(
      "\nÖffentliche Notizen:",
      all.filter(({ owner, isPrivate }) => owner !== null && !isPrivate),
    ),
  ].join("");
  const hidden = canWhisper
    ? await visibleNotes(
        all.filter(({ isPrivate }) => isPrivate),
        author,
      )
    : [];
  const whisper = hidden.length > 0 ? [table("Private Notizen:", hidden)] : [];
  if (shared) return { send: [author.mention + shared], whisper };
  return { send: whisper.length > 0 ? [] : [`${author.mention} Es gibt keine Notizen.`], whisper };
}

export async function notes(command: NoteCommand, request: Request): Promise<Answer> {
  if (command.kind === "notes") return listNotes(request);

  const { author, server, canWhisper, context } = request;
  const { name } = command;
  const note = await context.store.getNote(name, server);
  const allowed = !note || (await mayChange(note, author));
  const isPrivate = (note?.isPrivate && allowed) || (command.kind === "setNote" && command.access === "private");
  const say = (text: string): Answer => {
    const message = `${author.mention} ${text}`;
    return isPrivate && canWhisper ? { send: [], whisper: [message] } : { send: [message] };
  };

  if (isPrivate && !canWhisper) return say("Private Notizen gehen nur mit dem Befehl /notiz in Discord.");
  if (command.kind === "setNote") {
    if (!allowed) {
      return say(note.isPrivate ? `Der Name ${name} ist schon vergeben.` : onlyOwner(note));
    }
    const changed = await changeNote(request, command);
    return say(changed ? `${name} ist jetzt ${changed.value}.` : NOTE_RANGE);
  }

  if (!note || (note.isPrivate && !allowed)) return say(`Es gibt keine Notiz ${name}.`);
  if (command.kind === "note") return say(`${name} ist ${note.value}.`);
  if (!allowed) return say(onlyOwner(note));
  await context.store.deleteNote(name, server);
  return say(`${name} war ${note.value} und wurde nun gelöscht.`);
}

function onlyOwner({ key, owner }: Note): string {
  return `Nur <@${owner}> und Admins können ${key} ändern.`;
}
