import { accessOf, mayChange, maySee, NOTE_RANGE, type Note, type NoteAccess, noteName, saveNote } from "@dsabot/db";
import type { ChangeNoteCommand, NoteCommand } from "../command.ts";
import { formatNotes, noteLabel } from "../format.ts";
import type { Answer, Request } from "../types.ts";

const MAX_SHOWN = 20;

async function showNotes(term: string, { author, server, canWhisper, context }: Request): Promise<Answer> {
  const name = noteName(term);
  const matching = (await context.store.listNotes(server)).filter(({ key }) => key.toLowerCase().includes(name.toLowerCase()));
  const visible = matching.filter((note) => (canWhisper ? maySee(note, author) : !note.isPrivate));
  const shown = visible.sort((a, b) => a.key.length - b.key.length).slice(0, MAX_SHOWN);

  const table = (title: string, access: NoteAccess) => {
    const notes = shown.filter((note) => accessOf(note) === access);
    return notes.length > 0 ? `${title}\n\`\`\`${formatNotes(notes, context.now())}\`\`\`` : "";
  };
  const shared = table("", "group") + table("\nÖffentliche Notizen:", "public");
  const hidden = table("Private Notizen:", "private");
  const more = visible.length > MAX_SHOWN ? "\nEs gibt noch mehr Treffer, alle Notizen stehen auf der Website." : "";
  if (!shared && !hidden) return { send: [`${author.mention} Es gibt keine Notiz mit ${name} im Namen.`] };
  // In the channel, the hint could tell of private notes.
  const whispered = canWhisper ? (hidden + more).trim() : "";
  return {
    send: shared ? [author.mention + shared + (canWhisper ? "" : more)] : [],
    whisper: whispered ? [whispered] : [],
  };
}

/** Without access, a name means the author's own note if there is one, else the group note. */
async function findNote(command: ChangeNoteCommand, { author, server, context: { store } }: Request): Promise<Note | null> {
  if (typeof command.note === "number") {
    const note = await store.getNote(command.note);
    return note?.server === server && maySee(note, author) ? note : null;
  }
  const access = command.kind === "setNote" ? command.access : undefined;
  const own = access === "group" ? null : await store.findNote(command.note, server, author.id);
  return own ?? (!access || access === "group" ? store.findNote(command.note, server, null) : null);
}

export async function notes(command: NoteCommand, request: Request): Promise<Answer> {
  if (command.kind === "showNotes") return showNotes(command.term, request);

  const { author, server, canWhisper, context } = request;
  const say = (text: string, isPrivate = false): Answer => {
    const message = `${author.mention} ${text}`;
    return isPrivate ? { send: [], whisper: [message] } : { send: [message] };
  };
  if (command.kind === "deleteNote" && typeof command.note === "string") {
    return say("Wähle zum Löschen eine der Notizen aus, die Discord beim Tippen vorschlägt.");
  }

  const found = await findNote(command, request);
  if (!found && typeof command.note === "number") return say("Diese Notiz gibt es nicht.");
  if (found && !mayChange(found.owner, author)) return say(`Nur <@${found.owner}> und Admins können ${found.key} ändern.`);

  const access = command.kind === "setNote" ? command.access : undefined;
  const isPrivate = found?.isPrivate || access === "private";
  if (isPrivate && !canWhisper) {
    return { ...say("Private Notizen gehen nur mit /notiz in Discord oder in der Notizliste der Website."), isSecret: true };
  }
  if (command.kind === "deleteNote") {
    if (!found) return say("Diese Notiz gibt es nicht.");
    await context.store.deleteNote(found.id);
    return say(`${noteLabel(found)} war ${found.value} und wurde nun gelöscht.`, isPrivate);
  }

  if (found && access && (access === "group") !== (found.owner === null)) {
    return say("Eine Notiz der Gruppe bekommt keinen Besitzer und umgekehrt. Lege dafür eine neue an.", isPrivate);
  }
  const owner = !access || access === "group" ? null : author.id;
  const note = found ?? { key: String(command.note), server, owner, ownerName: null, isPrivate: false, value: 0n };
  const change = {
    ...note,
    isPrivate: access ? access === "private" : note.isPrivate,
    value: command.add ? note.value + command.value : command.value,
  };
  const saved = await saveNote(context.store, change, author, context.now());
  return say(saved ? `${noteLabel(saved)} ist jetzt ${saved.value}.` : NOTE_RANGE, isPrivate);
}
