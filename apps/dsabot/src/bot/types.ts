import type { Store, WikiSearch } from "@dsabot/db";
import type { Rng } from "@dsabot/rules";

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
}

export interface Reply {
  send: string[];
  die?: boolean;
}

export interface DispatchContext {
  store: Store;
  wiki: WikiSearch | null;
  rng: Rng;
  now: () => Date;
  isOwner: (author: Author) => Promise<boolean>;
}

/** A message in a channel the bot listens in. */
export interface Request {
  message: IncomingMessage;
  author: Author;
  content: string;
  server: string;
  context: DispatchContext;
}

/** The texts to send, or null if the message is not for this handler. */
export type Handler = (request: Request) => Promise<string[] | null>;

export function membersOnly(handler: Handler): Handler {
  return (request) => (request.author.isMember ? handler(request) : Promise.resolve(null));
}
