import { readFileSync } from "node:fs";
import { EmptyRangeError, type Rng } from "@dsabot/rules";

export interface RecordedMessage {
  author: string;
  content: string;
  dice: [number, number, number][];
  sent: string[];
  error?: string;
}

export interface Fixtures {
  now: string;
  channel: string;
  server: string;
  authors: Record<string, { mention: string; str: string }>;
  cases: { id: number; messages: RecordedMessage[] }[];
  dateToStr: { seconds: number; text: string }[];
}

export function loadFixtures(): Fixtures {
  return JSON.parse(readFileSync(new URL("../../../test/fixtures/parity.json", import.meta.url), "utf8"));
}

/** Returns the recorded dice in order and checks that each is drawn with the same range. */
export class ReplayRng implements Rng {
  private queue: [number, number, number][] = [];

  load(dice: [number, number, number][]): void {
    this.queue = [...dice];
  }

  get remaining(): number {
    return this.queue.length;
  }

  int(min: number, max: number): number {
    if (min > max) throw new EmptyRangeError(`empty range for randint(${min}, ${max})`);
    const next = this.queue.shift();
    if (!next) throw new Error(`drew randint(${min}, ${max}) but the Python bot drew no more dice`);
    const [low, high, value] = next;
    if (low !== min || high !== max)
      throw new Error(`drew randint(${min}, ${max}) where Python drew randint(${low}, ${high})`);
    return value;
  }
}
