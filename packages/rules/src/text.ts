import { alignLeft, alignRight, charLength } from "./strings.ts";

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

function ago(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}

export function formatAge(now: Date, then: Date): string {
  const totalSeconds = (now.getTime() - then.getTime()) / 1000;
  const days = Math.floor(totalSeconds / DAY);
  if (totalSeconds < 2 * MINUTE) return "a few moments ago";
  if (totalSeconds < HOUR) return ago(Math.floor(totalSeconds / MINUTE), "minute");
  if (totalSeconds < DAY) return ago(Math.floor(totalSeconds / HOUR), "hour");
  if (totalSeconds < 14 * DAY) return ago(days, "day");
  if (totalSeconds < 70 * DAY) return ago(Math.floor(days / 7), "week");
  if (totalSeconds < 300 * DAY) return ago(Math.floor(days / 30), "month");
  return "a long time ago";
}

export interface NoteRow {
  key: string;
  value: bigint;
  changedAt: Date;
}

export function formatNotes(notes: readonly NoteRow[], now: Date): string | null {
  if (notes.length === 0) return null;
  const keyWidth = Math.max(...notes.map((note) => charLength(note.key))) + 1;
  const valueWidth = Math.max(...notes.map((note) => String(note.value).length));
  return notes
    .map(
      (note) =>
        `${alignLeft(note.key, keyWidth)} ${alignRight(String(note.value), valueWidth)}      -- ${formatAge(now, note.changedAt)}`,
    )
    .join("\n");
}

export interface StatisticRow {
  sides: number;
  rolls: readonly number[];
}

const FULL_LIST = new Set([6, 20]);

function decimal(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

function median(counter: Map<number, number>, total: number): number {
  const sorted = [...counter.entries()].sort(([a], [b]) => a - b);
  const at = (index: number) => {
    let seen = 0;
    for (const [value, count] of sorted) {
      seen += count;
      if (index < seen) return value;
    }
    return Number.NaN;
  };
  return total % 2 === 1 ? at((total - 1) / 2) : (at(total / 2 - 1) + at(total / 2)) / 2;
}

function fullList(sides: number, counter: Map<number, number>): string {
  let text = `W${sides}:\n`;
  for (let i = 1; i <= sides; i++) text += `${alignRight(i, 2)} -> ${counter.get(i) ?? 0}\n`;
  return text;
}

function summary(sides: number, counter: Map<number, number>): string | null {
  const counts = [...counter.entries()];
  const total = counts.reduce((sum, [, count]) => sum + count, 0);
  if (total === 0) return null;
  const average = counts.reduce((sum, [value, count]) => sum + value * count, 0) / total;
  const throws = `${total} ${total === 1 ? "Wurf" : "Würfe"}`;
  return `W${sides}: ${throws}, Median ${decimal(median(counter, total))}, Durchschnitt ${decimal(average)}\n`;
}

export function formatStatistics(rows: readonly StatisticRow[]): string | null {
  const counts = new Map<number, Map<number, number>>();
  for (const row of rows) {
    const counter = counts.get(row.sides) ?? new Map<number, number>();
    counts.set(row.sides, counter);
    for (const roll of row.rolls) counter.set(roll, (counter.get(roll) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort(([a], [b]) => a - b);
  const lists = sorted.filter(([sides]) => FULL_LIST.has(sides)).map(([sides, counter]) => fullList(sides, counter));
  const summaries = sorted.flatMap(([sides, counter]) => (FULL_LIST.has(sides) ? [] : (summary(sides, counter) ?? [])));
  const sections = summaries.length > 0 ? [...lists, summaries.join("")] : lists;
  return sections.length > 0 ? sections.join("\n\n") : null;
}
