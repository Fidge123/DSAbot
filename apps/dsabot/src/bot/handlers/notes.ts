import { changeNote, MAX_NOTE, mayChange, type Note, visibleNotes } from "@dsabot/db";
import type { NoteCommand } from "../command.ts";
import { formatNotes } from "../format.ts";
import type { Answer, Request } from "../types.ts";

const NOTE_RANGE = `Eine Notiz kann nur Werte von -${MAX_NOTE} bis ${MAX_NOTE} speichern.`;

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

  if (isPrivate && !canWhisper)
    return say("Private Notizen gehen nur mit /notiz in Discord oder in der Notizliste der Website.");
  if (command.kind === "setNote") {
    if (!allowed) {
      return say(note.isPrivate ? `Der Name ${name} ist schon vergeben.` : onlyOwner(note));
    }
    const changed = await changeNote(context.store, command, { user: author, server, now: context.now() });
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
