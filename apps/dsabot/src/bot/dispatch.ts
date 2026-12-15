import type { Note, Store, WikiHit, WikiSearch } from "@dsabot/db";
import {
  type CheckState,
  charLength,
  createCheck,
  diceRoll,
  force,
  hitZoneLines,
  incompetentDie,
  isBotch,
  notesToStr,
  parseHitZone,
  type Rng,
  renderCheck,
  repeat,
  reroll,
  retry,
  statisticsToStr,
} from "@dsabot/rules";

export interface Author {
  id: string;
  tag: string;
  mention: string;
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

const FATE = /^(s?chips?|fate) (?<reroll>((r|reroll ?)|(k|keep ?))+)(?=\n?$)/iu;
const APTITUDE = /^(begabung|aptitude) (?<reroll>[1-3])(?=\n?$)/iu;
const INCOMPETENCE = /^(unfaehig|unfähig|incompetence|incompetent)(?=\n?$)/iu;
const RETRY = /^retry/iu;
const REPEAT = /^repeat/iu;
const FORCE = /^force/iu;
const NOTES = /^(notes|notizen)(?=\n?$)/iu;
const DELETE_NOTE = /^delete (note|notiz) (?<id>[\p{L}\p{N}_#]+)(?=\n?$)/iu;
const NOTE = /^(note|notiz):? ?(?<id>[\p{L}\p{N}_#]+) ?((?<op>(->|=)) ?(?<number>[+-]?[0-9]+))?(?=\n?$)/iu;
const WIKI = /^wiki (?<search>[^\n]*)(?=\n?$)/iu;
const STATS = /^(stats)(?=\n?$)/iu;

const INT64_MIN = -(2n ** 63n);
const INT64_MAX = 2n ** 63n - 1n;

export class Dispatcher {
  readonly lastCheck = new Map<string, CheckState>();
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

  private async render(state: CheckState, author: Author, server: string): Promise<string> {
    const { text, records } = renderCheck(state);
    for (const { rollType, rolls, sides } of records) {
      await this.context.store.saveStatistic({
        user: author.tag,
        rollType,
        rolls,
        sides,
        server,
        createdAt: this.context.now(),
      });
    }
    return text;
  }

  private async check(message: IncomingMessage, server: string): Promise<string[] | null> {
    const { author, content } = message;
    if (!author.isMember) return null;
    let state = createCheck(content, this.context.rng);
    if (!state) {
      const last = this.lastCheck.get(author.id);
      if (!last) return null;
      const followUp = await this.followUp(content, author, last, server);
      if (followUp === null) return null;
      if (typeof followUp === "string") return [author.mention + followUp];
      state = followUp;
    }
    this.lastCheck.set(author.id, state);
    return [author.mention + (await this.render(state, author, server))];
  }

  /** The check to show next, a refusal to show instead, or null if the message is no follow-up. */
  private async followUp(
    content: string,
    author: Author,
    check: CheckState,
    server: string,
  ): Promise<CheckState | string | null> {
    const { rng } = this.context;
    const cumulative = check.spec.kind === "CumulativeCheck";
    const fate = FATE.exec(content);
    if (fate) {
      if (isBotch(check.dice)) return " Einsatz von Schips nicht erlaubt";
      if (cumulative) return " Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt";
      // Only a lowercase r rerolls.
      const marks = [...(fate.groups?.reroll ?? "").replace(/reroll ?/giu, "r").replace(/keep ?/giu, "k")];
      const rerolls = marks.flatMap((mark, i) => (mark === "r" ? [i] : []));
      // Checked before a Schip is spent or a die rolled.
      if (rerolls.some((i) => i >= check.dice.rolls.length)) return tooFewDice(check);
      const noteId = `schips_${author.tag}`;
      const note =
        (await this.context.store.getNote(noteId, server)) ?? (await this.createNote(noteId, true, 3n, author, server));
      if (note.value === 0n) return " Keine Schips übrig!";
      await this.createNote(noteId, false, -1n, author, server);
      return rerolls.reduce((state, i) => reroll(state, i, rng), check);
    }
    const aptitude = APTITUDE.exec(content);
    if (aptitude) {
      if (isBotch(check.dice)) return " Einsatz von Begabung nicht erlaubt";
      if (cumulative) return " Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt";
      const i = Number(aptitude.groups?.reroll) - 1;
      if (i >= check.dice.rolls.length) return tooFewDice(check);
      return reroll(check, i, rng, true);
    }
    if (INCOMPETENCE.test(content)) {
      if (cumulative) return " Einsatz von Unfähig bei Sammelproben (bisher) nicht unterstützt";
      return reroll(check, incompetentDie(check), rng);
    }
    if (RETRY.test(content)) return retry(check, rng);
    if (REPEAT.test(content)) return repeat(check, rng);
    if (FORCE.test(content) && (check.spec.kind === "SkillCheck" || cumulative)) return force(check);
    return null;
  }

  private async createNote(key: string, override: boolean, value: bigint, author: Author, server: string): Promise<Note> {
    const { store } = this.context;
    const existing = await store.getNote(key, server);
    const newValue = existing && !override ? existing.value + value : value;
    if (newValue < INT64_MIN || newValue > INT64_MAX) throw new RangeError(`note value ${newValue} out of range`);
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

function tooFewDice(check: CheckState): string {
  return ` Die Probe hat nur ${check.dice.rolls.length} Würfel.`;
}

function sameHit(a: WikiHit, b: WikiHit): boolean {
  return a.title === b.title && a.url === b.url && a.body === b.body && a.score === b.score;
}

export function wikiAnswer(mention: string, hits: WikiHit[], bodyHits: WikiHit[]): string[] {
  const top = hits[0]?.score ?? 0;
  let matches = hits
    .filter((hit) => hit.score + 20 > top)
    .sort((a, b) => charLength(a.title) - charLength(b.title))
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
      if (charLength(next) + charLength(section) <= 2000) {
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
