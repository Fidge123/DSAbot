import type { NoteUser, Store, WikiSearch } from "@dsabot/db";
import type { Rng, RollRecord } from "@dsabot/rules";

export interface Author extends NoteUser {
  mention: string;
  /** False for webhooks, which may not roll or take notes. */
  isMember: boolean;
}

/** Who gave a command and where. */
export interface Origin {
  author: Author;
  channelId: string;
  serverId: string | null;
  /** Set if the author alone can be shown an answer. */
  canWhisper?: boolean;
}

/** A button under a check result; Schips offers the dice and preselects the failed ones. */
export type Action = { kind: "force" } | { kind: "schips"; rolls: readonly number[]; failed: number[] };

export interface DispatchContext {
  store: Store;
  wiki: WikiSearch;
  rng: Rng;
  now: () => Date;
}

export interface Request {
  author: Author;
  server: string;
  canWhisper: boolean;
  context: DispatchContext;
}

/** The messages to send, none if there is nothing to answer, and the dice rolled for the statistics. */
export interface Answer {
  send: string[];
  /** Messages that only the author may see. */
  whisper?: string[];
  /** Set if the command must not be quoted, as it is about a private note. */
  isSecret?: boolean;
  rolls?: RollRecord[];
  /** Set if the command was not understood or fits no last check; text messages then get no answer. */
  unclear?: boolean;
  /** Set for a new check, which takes the buttons from the author's previous check. */
  actions?: Action[];
}
