import type { Store, WikiSearch } from "@dsabot/db";
import type { Rng, RollRecord } from "@dsabot/rules";

export interface Author {
  id: string;
  tag: string;
  mention: string;
  /** False for webhooks, which may not roll or take notes. */
  isMember: boolean;
}

/** Who gave a command and where. */
export interface Origin {
  author: Author;
  channelId: string;
  serverId: string | null;
}

export interface IncomingMessage extends Origin {
  content: string;
  fromSelf: boolean;
}

/** A button under a check result; Schips offers the dice and preselects the failed ones. */
export type Action = { kind: "force" } | { kind: "schips"; rolls: number[]; failed: number[] };

export interface DispatchContext {
  store: Store;
  wiki: WikiSearch | null;
  rng: Rng;
  now: () => Date;
}

export interface Request {
  author: Author;
  server: string;
  context: DispatchContext;
}

/** The messages to send, none if there is nothing to answer, and the dice rolled for the statistics. */
export interface Answer {
  send: string[];
  rolls?: RollRecord[];
  /** Set if the command was not understood or fits no last check; text messages then get no answer. */
  unclear?: boolean;
  /** Set for a new check, which takes the buttons from the author's previous check. */
  actions?: Action[];
}
