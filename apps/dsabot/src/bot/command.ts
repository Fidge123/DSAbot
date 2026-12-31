import type { NoteChange } from "@dsabot/db";
import type { Category, CheckSpec, Size } from "@dsabot/rules";

export type RerollCommand = { kind: "schips"; reroll: number[] } | { kind: "begabung"; die: number } | { kind: "unfähig" };

export type FollowUp = RerollCommand | { kind: "retry" | "repeat" | "force" };

export type CheckCommand = { kind: "check"; spec: CheckSpec } | FollowUp;

export type NoteCommand =
  { kind: "notes" } | { kind: "note" | "deleteNote"; name: string } | ({ kind: "setNote" } & NoteChange);

/** What a text command, a slash command, a button or the helper website asks for. */
export type Command =
  | CheckCommand
  | NoteCommand
  | { kind: "roll"; text: string }
  | { kind: "hitZone"; size: Size; category: Category }
  | { kind: "wiki"; term: string }
  | { kind: "help" | "stats" };
