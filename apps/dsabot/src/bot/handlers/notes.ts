import { accessOf, mayChange, NOTE_RANGE, type NoteAccess, noteName, saveNote, visibleNotes } from "@dsabot/db";
import type { ChangeNoteCommand, NoteCommand } from "../command.ts";
import { formatNotes } from "../format.ts";
import type { Answer, Request } from "../types.ts";

const MAX_SHOWN = 20;

async function showNotes(term: string, { author, server, canWhisper, context }: Request): Promise<Answer> {
  const name = noteName(term);
  const matching = (await context.store.listNotes(server)).filter(({ key }) => key.toLowerCase().includes(name.toLowerCase()));
  const visible = canWhisper ? await visibleNotes(matching, author) : matching.filter(({ isPrivate }) => !isPrivate);
  const shown = visible.sort((a, b) => a.key.length - b.key.length).slice(0, MAX_SHOWN);

  const table = (title: string, access: NoteAccess) => {
    const notes = shown.filter((note) => accessOf(note) === access);
    return notes.length > 0 ? `${title}\n\`\`\`${formatNotes(notes, context.now())}\`\`\`` : "";
  };
  const shared = table("", "group") + table("\nÖffentliche Notizen:", "public");
  const hidden = table("Private Notizen:", "private");
  const more = visible.length > MAX_SHOWN ? "\nEs gibt noch mehr Treffer, alle Notizen stehen auf der Website." : "";
  if (!shared && !hidden) return { send: [`${author.mention} Es gibt keine Notiz mit ${name} im Namen.`] };
  return { send: shared ? [author.mention + shared + more] : [], whisper: hidden ? [hidden + (shared ? "" : more)] : [] };
}

/** Without an owner or access, a name means the author's own note if there is one, else the group note. */
async function ownerOf({ name, owner, access }: ChangeNoteCommand, { author, server, context }: Request) {
  if (owner) return owner;
  if (access) return access === "group" ? null : author.id;
  return (await context.store.getNote(name, server, author.id)) ? author.id : null;
}

export async function notes(command: NoteCommand, request: Request): Promise<Answer> {
  if (command.kind === "showNotes") return showNotes(command.term, request);

  const { author, server, canWhisper, context } = request;
  const { name, access } = command;
  const owner = await ownerOf(command, request);
  const note = await context.store.getNote(name, server, owner);
  const allowed = await mayChange(owner, author);
  const isPrivate = allowed && (note?.isPrivate || access === "private");
  if (isPrivate && !canWhisper) {
    return {
      send: [`${author.mention} Private Notizen gehen nur mit /notiz in Discord oder in der Notizliste der Website.`],
      isSecret: true,
    };
  }
  const say = (text: string): Answer => {
    const message = `${author.mention} ${text}`;
    return isPrivate ? { send: [], whisper: [message] } : { send: [message] };
  };

  const isOthers = owner !== null && owner !== author.id;
  const missing = `Es gibt keine Notiz ${name}${isOthers ? ` von <@${owner}>` : ""}.`;
  if (!allowed) return say(note && !note.isPrivate ? `Nur <@${owner}> und Admins können ${name} ändern.` : missing);
  if (!note && (isOthers || command.kind === "deleteNote")) return say(missing);

  if (command.kind === "setNote") {
    const value = note && command.add ? note.value + command.value : command.value;
    const change = {
      key: name,
      server,
      owner,
      ownerName: owner === author.id ? author.tag : (note?.ownerName ?? null),
      isPrivate: access ? access === "private" : (note?.isPrivate ?? false),
      value,
    };
    return say((await saveNote(context.store, change, author, context.now())) ? `${name} ist jetzt ${value}.` : NOTE_RANGE);
  }
  await context.store.deleteNote(name, server, owner);
  return say(`${name} war ${note?.value} und wurde nun gelöscht.`);
}
