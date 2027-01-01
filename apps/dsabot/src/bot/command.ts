import type { NoteAccess } from "@dsabot/db";
import type { Category, CheckSpec, Size } from "@dsabot/rules";

export type RerollCommand = { kind: "schips"; reroll: number[] } | { kind: "begabung"; die: number } | { kind: "unfähig" };

export type FollowUp = RerollCommand | { kind: "retry" | "repeat" | "force" };

export type CheckCommand = { kind: "check"; spec: CheckSpec } | FollowUp;

export type NoteCommand =
  | { kind: "showNotes"; term: string }
  /** The note is given by its id if it was picked from the suggestions, else by its name. */
  | { kind: "setNote"; note: number | string; access?: NoteAccess | undefined; value: bigint; add: boolean }
  | { kind: "deleteNote"; note: number }
  /** A note that has to be picked from the suggestions was typed. */
  | { kind: "unpickedNote" };

export interface SchipsCommand {
  kind: "schipsLeft";
  change?: { value: number; add: boolean };
  /** The id of another player. */
  player?: string | undefined;
}

/** What a text command, a slash command, a button or the helper website asks for. */
export type Command =
  | CheckCommand
  | NoteCommand
  | SchipsCommand
  | { kind: "roll"; text: string }
  | { kind: "hitZone"; size: Size; category: Category }
  | { kind: "wiki"; term: string }
  | { kind: "help" | "stats" };
