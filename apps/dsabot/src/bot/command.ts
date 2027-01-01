import type { NoteAccess } from "@dsabot/db";
import type { Category, CheckSpec, Size } from "@dsabot/rules";

export type RerollCommand = { kind: "schips"; reroll: number[] } | { kind: "begabung"; die: number } | { kind: "unfähig" };

export type FollowUp = RerollCommand | { kind: "retry" | "repeat" | "force" };

export type CheckCommand = { kind: "check"; spec: CheckSpec } | FollowUp;

export interface NoteTarget {
  name: string;
  /** Picks the group note or the author's own one, and sets who may see that. */
  access?: NoteAccess | undefined;
  /** The id of another owner. */
  owner?: string | undefined;
}

export type ChangeNoteCommand = NoteTarget & ({ kind: "setNote"; value: bigint; add: boolean } | { kind: "deleteNote" });

export type NoteCommand = { kind: "showNotes"; term: string } | ChangeNoteCommand;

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
