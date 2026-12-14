// The few Discord REST calls the driver needs, through fetch; no gateway connection, so no intents to grant.

export const API = "https://discord.com/api/v10";

export interface DiscordMessage {
  id: string;
  content: string;
  author: { id: string; bot?: boolean };
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;
export type Sleep = (ms: number) => Promise<void>;

export const sleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class DiscordError extends Error {}

export class Rest {
  private readonly token: string;
  private readonly fetch: Fetch;
  private readonly sleep: Sleep;

  constructor(token: string, options: { fetch?: Fetch; sleep?: Sleep } = {}) {
    this.token = token;
    this.fetch = options.fetch ?? ((url, init) => fetch(url, init));
    this.sleep = options.sleep ?? sleep;
  }

  /** Retries after a 429 for as long as Discord asks; every other failure throws. */
  async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    for (let attempt = 0; attempt < 5; attempt++) {
      const init: RequestInit = {
        method,
        headers: {
          authorization: `Bot ${this.token}`,
          "content-type": "application/json",
          "user-agent": "DiscordBot (https://github.com/Fidge123/DSAbot, e2e)",
        },
      };
      if (body !== undefined) init.body = JSON.stringify(body);
      const response = await this.fetch(`${API}${path}`, init);
      if (response.status === 429) {
        const { retry_after: retryAfter = 1 } = (await response.json()) as { retry_after?: number };
        await this.sleep(Math.ceil(retryAfter * 1000) + 100);
        continue;
      }
      if (!response.ok) throw new DiscordError(`${method} ${path}: ${response.status} ${await response.text()}`);
      return (await response.json()) as T;
    }
    throw new DiscordError(`${method} ${path}: still rate limited after 5 attempts`);
  }

  me(): Promise<{ id: string; username: string }> {
    return this.request("GET", "/users/@me");
  }

  send(channelId: string, content: string): Promise<DiscordMessage> {
    // No mentions are resolved, so a test message never pings anyone.
    return this.request("POST", `/channels/${channelId}/messages`, { content, allowed_mentions: { parse: [] } });
  }

  /** Messages after the given one, oldest first. */
  async after(channelId: string, messageId: string): Promise<DiscordMessage[]> {
    const messages = await this.request<DiscordMessage[]>(
      "GET",
      `/channels/${channelId}/messages?after=${messageId}&limit=50`,
    );
    return messages.sort((a, b) => (BigInt(a.id) < BigInt(b.id) ? -1 : 1));
  }
}
