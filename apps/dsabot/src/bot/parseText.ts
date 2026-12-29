import { parseCheck, parseHitZone } from "@dsabot/rules";
import type { Command, FollowUp, NoteCommand } from "./command.ts";

const HELP = /^help$/iu;
const STATS = /^stats(?=\n?$)/iu;
const WIKI = /^wiki (?<term>[^\n]*)(?=\n?$)/iu;

const FATE = /^(s?chips?|fate) (?<marks>((r|reroll ?)|(k|keep ?))+)(?=\n?$)/iu;
const APTITUDE = /^(begabung|aptitude) (?<die>[1-3])(?=\n?$)/iu;
const INCOMPETENCE = /^(unfaehig|unfähig|incompetence|incompetent)(?=\n?$)/iu;
const RETRY = /^retry/iu;
const REPEAT = /^repeat/iu;
const FORCE = /^force/iu;

const NOTES = /^(notes|notizen)(?=\n?$)/iu;
const DELETE_NOTE = /^delete (note|notiz) (?<name>[\p{L}\p{N}_#]+)(?=\n?$)/iu;
const NOTE = /^(note|notiz):? ?(?<name>[\p{L}\p{N}_#]+) ?((?<op>(->|=)) ?(?<value>[+-]?[0-9]+))?(?=\n?$)/iu;

/** The dice marked with r in marks such as rkr. */
export function rerolls(marks: string): number[] {
  return [...marks].flatMap((mark, i) => (mark === "r" ? [i] : []));
}

function parseFollowUp(content: string): FollowUp | null {
  const marks = FATE.exec(content)?.groups?.marks;
  if (marks) {
    return {
      kind: "schips",
      reroll: rerolls(
        marks
          .toLowerCase()
          .replace(/reroll ?/g, "r")
          .replace(/keep ?/g, "k"),
      ),
    };
  }
  const die = APTITUDE.exec(content)?.groups?.die;
  if (die) return { kind: "begabung", die: Number(die) };
  if (INCOMPETENCE.test(content)) return { kind: "unfähig" };
  if (RETRY.test(content)) return { kind: "retry" };
  if (REPEAT.test(content)) return { kind: "repeat" };
  return FORCE.test(content) ? { kind: "force" } : null;
}

function parseNote(content: string): NoteCommand | null {
  if (NOTES.test(content)) return { kind: "notes" };
  const deleted = DELETE_NOTE.exec(content)?.groups?.name;
  if (deleted) return { kind: "deleteNote", name: deleted };
  const { name, op, value } = NOTE.exec(content)?.groups ?? {};
  if (!name) return null;
  return value ? { kind: "setNote", name, value: BigInt(value), add: op === "->" } : { kind: "note", name };
}

/** Text that is no other command is tried as a roll, which gets no answer if it is none. */
export function parseText(content: string): Command {
  if (HELP.test(content)) return { kind: "help" };
  const spec = parseCheck(content);
  if (spec) return { kind: "check", spec };
  const command = parseFollowUp(content) ?? parseNote(content);
  if (command) return command;
  const term = WIKI.exec(content)?.groups?.term;
  if (term !== undefined) return { kind: "wiki", term };
  const hitZone = parseHitZone(content);
  if (hitZone) return { kind: "hitZone", ...hitZone };
  return STATS.test(content) ? { kind: "stats" } : { kind: "roll", text: content };
}
