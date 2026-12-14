import { type Case, pattern, type Step } from "./cases.ts";
import type { DiscordMessage, Rest, Sleep } from "./rest.ts";

export interface RunOptions {
  channelId: string;
  sleep: Sleep;
  now?: () => number;
  log?: (line: string) => void;
  /** Time between two messages of the driver; Discord allows about five per five seconds in a channel. */
  spacingMs?: number;
  pollMs?: number;
  /** How long to wait for a reply before failing. */
  timeoutMs?: number;
  /** How long to wait for further replies, and for none where none are expected. */
  quietMs?: number;
}

export class Mismatch extends Error {}

type Client = Pick<Rest, "me" | "send" | "after">;

function quote(text: string): string {
  return text
    .split("\n")
    .map((line) => `      | ${line}`)
    .join("\n");
}

export class Runner {
  private readonly rest: Client;
  private readonly options: Required<RunOptions>;
  private lastSend = Number.NEGATIVE_INFINITY;

  constructor(rest: Client, options: RunOptions) {
    this.rest = rest;
    this.options = {
      now: Date.now,
      log: console.log,
      spacingMs: 1200,
      pollMs: 750,
      timeoutMs: 20_000,
      quietMs: 2500,
      ...options,
    };
  }

  /** Runs the cases in order and throws a Mismatch at the first wrong answer. */
  async run(cases: Case[]): Promise<void> {
    const me = await this.rest.me();
    const mention = `<@${me.id}>`;
    for (const testCase of cases) {
      this.options.log(`${testCase.name}`);
      for (const step of testCase.steps) {
        const replies = await this.exchange(step, me.id);
        this.check(step, replies, mention);
        this.options.log(`  ✓ ${JSON.stringify(step.send)} → ${replies.length} ${replies.length === 1 ? "reply" : "replies"}`);
      }
    }
  }

  private async exchange(step: Step, selfId: string): Promise<DiscordMessage[]> {
    const { sleep, now, spacingMs, pollMs, timeoutMs, quietMs, channelId } = this.options;
    const wait = this.lastSend + spacingMs - now();
    if (wait > 0) await sleep(wait);
    const sent = await this.rest.send(channelId, step.send);
    this.lastSend = now();
    const replies = async () => (await this.rest.after(channelId, sent.id)).filter((m) => m.author.id !== selfId);

    const deadline = now() + (step.expect.length === 0 ? quietMs : timeoutMs);
    let received = await replies();
    while (received.length < Math.max(step.expect.length, 1) && now() < deadline) {
      await sleep(pollMs);
      received = await replies();
    }
    // Wait a little for replies beyond the expected ones.
    if (step.expect.length > 0 && received.length === step.expect.length) {
      await sleep(quietMs);
      received = await replies();
    }
    return received;
  }

  private check(step: Step, replies: DiscordMessage[], mention: string): void {
    const problems: string[] = [];
    if (replies.length !== step.expect.length) {
      problems.push(`expected ${step.expect.length} replies, got ${replies.length}`);
    }
    step.expect.forEach((expected, i) => {
      const reply = replies[i];
      if (reply && !pattern(expected, mention).test(reply.content)) {
        problems.push(`reply ${i + 1} does not match /${expected}/:\n${quote(reply.content)}`);
      }
    });
    if (problems.length > 0) {
      const received = replies.map((r, i) => `    reply ${i + 1}:\n${quote(r.content)}`).join("\n");
      throw new Mismatch(`${JSON.stringify(step.send)}: ${problems.join("; ")}\n${received}`);
    }
  }
}
