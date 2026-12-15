import { MAX_SIDES } from "./math.ts";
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

export function formatStatistics(rows: readonly StatisticRow[]): string | null {
  const counts = new Map<number, Map<number, number>>();
  for (const row of rows.filter(({ sides }) => sides <= MAX_SIDES)) {
    const counter = counts.get(row.sides) ?? new Map<number, number>();
    counts.set(row.sides, counter);
    for (const roll of row.rolls) counter.set(roll, (counter.get(roll) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([sides, counter]) => {
      let text = `W${sides}:\n`;
      for (let i = 1; i <= sides; i++) text += `${alignRight(i, 2)} -> ${counter.get(i) ?? 0}\n`;
      return text;
    })
    .join("\n\n");
}
