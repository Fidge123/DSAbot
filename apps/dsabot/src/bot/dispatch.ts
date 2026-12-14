// What the bot answers to a message, ported from bot/bot.py and the modules it calls.
// The order of handlers, the dice they draw and the writes they make before a failure all follow the Python bot,
// which test/fixtures/parity.json records.

import {
  type Check,
  CumulativeCheck,
  createCheck,
  diceRoll,
  hitZoneLines,
  len,
  notesToStr,
  parseHitZone,
  type Rng,
  SkillCheck,
  statisticsToStr,
} from "@dsabot/rules";
import type { Note, StatisticRecord, Store, WikiHit, WikiSearch } from "./store.ts";

export interface Author {
  id: string;
  /** str(member) in discord.py: the username, with `#discriminator` for accounts that still have one. */
  tag: string;
  mention: string;
  /** Whether the author is a member of the server; webhooks are not. */
  isMember: boolean;
}

export interface IncomingMessage {
  content: string;
  author: Author;
  channelId: string;
  /** null in direct messages. */
  serverId: string | null;
  fromSelf: boolean;
}

export interface Reply {
  /** Texts to send in the channel, in order. */
  send: string[];
  /** The owner's DIE: react with a skull, send the texts, then shut down. */
  die?: boolean;
}

export interface DispatchContext {
  store: Store;
  /** null when the wiki search is not set up. */
  wiki: WikiSearch | null;
  rng: Rng;
  now: () => Date;
  isOwner: (author: Author) => Promise<boolean>;
}

/** Raised where the Python bot raises; the message gets no answer, writes made before stay. */
export class HandlerError extends Error {}

const FATE = /^(s?chips?|fate) (?<reroll>((r|reroll ?)|(k|keep ?))+)(?=\n?$)/iu;
const APTITUDE = /^(begabung|aptitude) (?<reroll>[1-3])(?=\n?$)/iu;
const INCOMPETENCE = /^(unfaehig|unfähig|incompetence|incompetent)(?=\n?$)/iu;
const RETRY = /retry/iu;
const REPEAT = /repeat/iu;
const FORCE = /force/iu;
const NOTES = /^(notes|notizen)(?=\n?$)/iu;
const DELETE_NOTE = /^delete (note|notiz) (?<id>[\p{L}\p{N}_#]+)(?=\n?$)/iu;
const NOTE = /^(note|notiz):? ?(?<id>[\p{L}\p{N}_#]+) ?((?<op>(->|=)) ?(?<number>[+-]?[0-9]+))?(?=\n?$)/iu;
const WIKI = /^wiki (?<search>[^\n]*)(?=\n?$)/iu;
const STATS = /^(stats)(?=\n?$)/iu;

const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;

/** The last check per author, for Retry, Schips and the other follow-ups; in memory like Python's lastCheck. */
export class Dispatcher {
  readonly lastCheck = new Map<string, Check>();
  readonly context: DispatchContext;

  constructor(context: DispatchContext) {
    this.context = context;
  }

  async handle(message: IncomingMessage): Promise<Reply> {
    const { store } = this.context;
    if (message.fromSelf || message.serverId === null) return { send: [] };
    const server = message.serverId;

    if (!(await store.isPermitted(message.channelId))) {
      if (message.content === "SUMMON") {
        await store.addChannel({ id: message.channelId, server, addedAt: this.context.now(), addedBy: message.author.tag });
        return { send: ["I'm listening for rolls here!"] };
      }
      return { send: [] };
    }

    if (message.content === "DIE" && (await this.context.isOwner(message.author))) {
      return { send: ["I shall die."], die: true };
    }

    if (message.content.toLowerCase() === "help") {
      return { send: [`${message.author.mention} Würfelhelfer: https://fidge123.github.io/DSAbot/`] };
    }

    const handlers = [
      () => this.channel(message),
      () => this.check(message, server),
      () => this.note(message, server),
      () => this.wiki(message),
      () => this.hitZone(message, server),
      () => this.stats(message, server),
      () => this.diceRoll(message, server),
    ];
    for (const handler of handlers) {
      const reply = await handler();
      if (reply) return { send: reply };
    }
    return { send: [] };
  }

  private async channel(message: IncomingMessage): Promise<string[] | null> {
    if (message.content === "SUMMON") return ["I am already listening"];
    if (message.content === "BEGONE") {
      await this.context.store.removeChannel(message.channelId);
      return ["I have left"];
    }
    return null;
  }

  /** Stores the rolls a check records while it renders, also when it fails afterwards. */
  private async render(check: Check, author: Author, server: string): Promise<string> {
    const records: StatisticRecord[] = [];
    try {
      return check.render((rollType, rolls, sides) =>
        records.push({ user: author.tag, rollType, rolls, sides, server, createdAt: this.context.now() }),
      );
    } finally {
      for (const record of records) await this.context.store.saveStatistic(record);
    }
  }

  private async check(message: IncomingMessage, server: string): Promise<string[] | null> {
    const { author, content } = message;
    if (!author.isMember) return null;
    const check = createCheck(content, this.context.rng);
    if (check) {
      this.lastCheck.set(author.id, check);
      return [author.mention + (await this.render(check, author, server))];
    }
    const last = this.lastCheck.get(author.id);
    if (!last) return null;
    last.rng = this.context.rng;
    for (const followUp of [this.fate, this.aptitude, this.incompetence, this.retry, this.repeat, this.force]) {
      const response = await followUp.call(this, content, author, last, server);
      if (response) return [author.mention + response];
    }
    return null;
  }

  private async fate(content: string, author: Author, check: Check, server: string): Promise<string | null> {
    const match = FATE.exec(content);
    if (!match) return null;
    if (check.rolls.botch) return " Einsatz von Schips nicht erlaubt";
    if (check instanceof CumulativeCheck) return " Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt";
    // Only a lowercase r rerolls, as in schip_split.
    const marks = [...(match.groups?.reroll ?? "").replace(/reroll ?/giu, "r").replace(/keep ?/giu, "k")];
    const rerolls = marks.flatMap((mark, i) => (mark === "r" ? [i] : []));
    // Checked before a Schip is spent or a die rolled.
    if (rerolls.some((i) => i >= check.rolls.length)) return tooFewDice(check);
    const noteId = `schips_${author.tag}`;
    let note = await this.context.store.getNote(noteId, server);
    if (!note) note = await this.createNote(noteId, true, 3n, author, server);
    if (note.value === 0n) return " Keine Schips übrig!";
    await this.createNote(noteId, false, -1n, author, server);
    for (const i of rerolls) check.rolls.reroll(i);
    return this.render(check, author, server);
  }

  private async aptitude(content: string, author: Author, check: Check, server: string): Promise<string | null> {
    const match = APTITUDE.exec(content);
    if (!match) return null;
    if (check.rolls.botch) return " Einsatz von Begabung nicht erlaubt";
    if (check instanceof CumulativeCheck) return " Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt";
    const i = Number(match.groups?.reroll) - 1;
    if (i >= check.rolls.length) return tooFewDice(check);
    check.rolls.reroll(i, true);
    return this.render(check, author, server);
  }

  private async incompetence(content: string, author: Author, check: Check, server: string): Promise<string | null> {
    if (!INCOMPETENCE.test(content)) return null;
    if (check instanceof CumulativeCheck) return " Einsatz von Unfähig bei Sammelproben (bisher) nicht unterstützt";
    // The lowest roll, then the lowest attribute value, then the first.
    const pairs = check.rolls.rolls.slice(0, check.eav.length).map((roll, i) => ({ i, roll, eav: check.eav[i] as number }));
    const best = pairs.reduce((prev, curr) => {
      if (prev.roll !== curr.roll) return prev.roll < curr.roll ? prev : curr;
      return curr.eav < prev.eav ? curr : prev;
    });
    check.rolls.reroll(best.i);
    return this.render(check, author, server);
  }

  private async retry(content: string, author: Author, check: Check, server: string): Promise<string | null> {
    if (!RETRY.test(content)) return null;
    if (check instanceof CumulativeCheck) check.initialMod = (check.initialMod as number) - 1;
    else check.modifier -= 1;
    check.recalculate();
    return this.render(check, author, server);
  }

  private async repeat(content: string, author: Author, check: Check, server: string): Promise<string | null> {
    if (!REPEAT.test(content)) return null;
    check.recalculate();
    return this.render(check, author, server);
  }

  private async force(content: string, author: Author, check: Check, server: string): Promise<string | null> {
    if (!FORCE.test(content) || !(check instanceof SkillCheck)) return null;
    check.force();
    return this.render(check, author, server);
  }

  /** create_note in bot/note.py: sets or adds to a note and returns it. */
  private async createNote(key: string, override: boolean, value: bigint, author: Author, server: string): Promise<Note> {
    const { store } = this.context;
    const existing = await store.getNote(key, server);
    const newValue = existing && !override ? existing.value + value : value;
    // Pony refuses values outside a 64-bit integer.
    if (newValue < INT64_MIN || newValue > INT64_MAX) throw new HandlerError(`note value ${newValue} out of range`);
    const note: Note = { key, server, value: newValue, changedAt: this.context.now(), changedBy: author.tag };
    await store.putNote(note);
    return note;
  }

  private async note(message: IncomingMessage, server: string): Promise<string[] | null> {
    const { author, content } = message;
    if (!author.isMember) return null;
    const { store } = this.context;

    if (NOTES.test(content)) {
      const table = notesToStr(await store.listNotes(server), this.context.now());
      return [author.mention + (table === null ? " Es gibt keine Notizen." : `\n\`\`\`${table}\`\`\``)];
    }

    const remove = DELETE_NOTE.exec(content);
    if (remove) {
      const id = remove.groups?.id as string;
      const note = await store.getNote(id, server);
      if (!note) return [`${author.mention} Es gibt keine Notiz ${id}.`];
      await store.deleteNote(id, server);
      return [`${author.mention} ${note.key} war ${note.value} und wurde nun gelöscht.`];
    }

    const create = NOTE.exec(content);
    if (create) {
      const id = create.groups?.id as string;
      const number = create.groups?.number;
      if (number === undefined) {
        const note = await store.getNote(id, server);
        return [`${author.mention} ${note ? `${note.key} ist ${note.value}.` : `Es gibt keine Notiz ${id}.`}`];
      }
      const note = await this.createNote(id, create.groups?.op === "=", BigInt(number), author, server);
      return [`${author.mention} ${note.key} ist jetzt ${note.value}.`];
    }
    return null;
  }

  private async wiki(message: IncomingMessage): Promise<string[] | null> {
    const match = WIKI.exec(message.content);
    if (!match) return null;
    const mention = message.author.mention;
    const wiki = this.context.wiki;
    if (!wiki) return [`${mention} Die Wiki-Suche ist nicht eingerichtet.`];
    const term = match.groups?.search ?? "";
    let hits: WikiHit[];
    let bodyHits: WikiHit[];
    try {
      hits = await wiki.find(term, false);
      bodyHits = hits.length === 0 || (hits[0] as WikiHit).score < 60 ? await wiki.find(term, true) : [];
    } catch {
      return [`${mention} Die Wiki-Suche ist gerade nicht erreichbar.`];
    }
    return wikiAnswer(mention, hits, bodyHits);
  }

  private async hitZone(message: IncomingMessage, server: string): Promise<string[] | null> {
    const parsed = parseHitZone(message.content);
    if (!parsed || !message.author.isMember) return null;
    const die = this.context.rng.int(1, 20);
    const lines = hitZoneLines(parsed.size, parsed.category, die);
    await this.context.store.saveStatistic({
      user: message.author.tag,
      rollType: "HitZone",
      rolls: [die],
      sides: 20,
      server,
      createdAt: this.context.now(),
    });
    return [`${message.author.mention} - Ergebnis: ${die}\n${lines.join("\n")}`];
  }

  private async stats(message: IncomingMessage, server: string): Promise<string[] | null> {
    if (!message.author.isMember || !STATS.test(message.content)) return null;
    const table = statisticsToStr(await this.context.store.statistics(server));
    return [message.author.mention + (table === null ? " Keine Würfelergebnisse gespeichert." : `\n\`\`\`${table}\`\`\``)];
  }

  private async diceRoll(message: IncomingMessage, server: string): Promise<string[] | null> {
    if (!message.author.isMember) return null;
    const roll = diceRoll(message.content, this.context.rng);
    if (!roll) return null;
    for (const [sides, rolls] of roll.rolls) {
      await this.context.store.saveStatistic({
        user: message.author.tag,
        rollType: "DiceRoll",
        rolls,
        sides,
        server,
        createdAt: this.context.now(),
      });
    }
    return [message.author.mention + roll.text];
  }
}

function tooFewDice(check: Check): string {
  return ` Die Probe hat nur ${check.rolls.length} Würfel.`;
}

function sameHit(a: WikiHit, b: WikiHit): boolean {
  return a.title === b.title && a.url === b.url && a.body === b.body && a.score === b.score;
}

/** Ranking and messages of the wiki search, ported from create_response in bot/wiki.py. */
export function wikiAnswer(mention: string, hits: WikiHit[], bodyHits: WikiHit[]): string[] {
  const top = hits[0]?.score ?? 0;
  let matches = hits
    .filter((hit) => hit.score + 20 > top)
    .sort((a, b) => len(a.title) - len(b.title))
    .sort((a, b) => b.score - a.score);
  if (bodyHits.length > 0) {
    const weight = (hit: WikiHit) => hit.score * (bodyHits.some((bodyHit) => sameHit(bodyHit, hit)) ? 6 : 1);
    matches = [...matches, ...bodyHits].sort((a, b) => weight(b) - weight(a)).slice(0, 5);
  }
  const messages = [[mention, ...matches.map((hit) => `${hit.title} (${hit.score}%): <${hit.url}>`)].join("\n")];
  const first = matches[0];
  if (first && first.score > 80 && first.body) {
    let next = `**${first.title}**`;
    for (const section of first.body.split("\n\n")) {
      if (len(next) + len(section) <= 2000) {
        next = `${next}\n${section}`;
      } else {
        messages.push([...next].slice(0, 2000).join(""));
        next = section;
      }
    }
    if (next) messages.push(next);
  }
  return messages;
}
