import type { Store, WikiSearch } from "@dsabot/db";
import type { Rng, RollRecord } from "@dsabot/rules";

export interface Author {
  id: string;
  tag: string;
  mention: string;
  /** False for webhooks, which may not roll or take notes. */
  isMember: boolean;
}

export interface IncomingMessage {
  content: string;
  author: Author;
  channelId: string;
  serverId: string | null;
  fromSelf: boolean;
  addressed: boolean;
}

/** A button under a check result; Schips offers the dice and preselects the failed ones. */
export type Action = { kind: "force" } | { kind: "schips"; rolls: number[]; failed: number[] };

export interface Reply {
  send: string[];
  die?: boolean;
  /** Set for a new check, which takes the buttons from the author's previous check. */
  actions?: Action[];
}

export interface DispatchContext {
  store: Store;
  wiki: WikiSearch | null;
  rng: Rng;
  now: () => Date;
  isOwner: (author: Author) => Promise<boolean>;
}

export interface Request {
  author: Author;
  content: string;
  addressed: boolean;
  channelId: string;
  server: string;
  context: DispatchContext;
}

/** The messages to send, and the dice rolled for the statistics. */
export interface Answer {
  send: string[];
  rolls?: RollRecord[];
  actions?: Action[];
}

export type Handler = (request: Request) => Promise<Answer | null>;

export function membersOnly(handler: Handler): Handler {
  return async (request) => (request.author.isMember ? handler(request) : null);
}
