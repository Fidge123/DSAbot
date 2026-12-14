// Formatting of notes and statistics, ported from bot/note.py and bot/stats.py.

import { len, ljust, rjust } from "./py.ts";

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86400;

/**
 * How long ago `then` was, like note.date_to_str.
 * Python compares the whole timedelta but prints its `.seconds`, which leaves out whole days: one day and three hours is "3 hours ago".
 */
export function dateToStr(now: Date, then: Date): string {
  const totalSeconds = (now.getTime() - then.getTime()) / 1000;
  const days = Math.floor(totalSeconds / DAY);
  const seconds = Math.floor(totalSeconds - days * DAY);
  if (totalSeconds < 2 * MINUTE) return "a few moments ago";
  if (totalSeconds < HOUR) return `${Math.floor(seconds / MINUTE)} minutes ago`;
  if (totalSeconds < 2 * DAY) return `${Math.floor(seconds / HOUR)} hours ago`;
  if (totalSeconds < 14 * DAY) return `${days} days ago`;
  if (totalSeconds < 70 * DAY) return `${Math.floor(days / 7)} weeks ago`;
  if (totalSeconds < 300 * DAY) return `${Math.floor(days / 30)} months ago`;
  return "a long time ago";
}

export interface NoteRow {
  key: string;
  value: bigint;
  changedAt: Date;
}

/** The note table, for notes already ordered by change time and key; null when there are none. */
export function notesToStr(notes: readonly NoteRow[], now: Date): string | null {
  if (notes.length === 0) return null;
  const keyWidth = Math.max(...notes.map((note) => len(note.key))) + 1;
  const valueWidth = Math.max(...notes.map((note) => String(note.value).length));
  return notes
    .map(
      (note) =>
        `${ljust(note.key, keyWidth)} ${rjust(String(note.value), valueWidth)}      -- ${dateToStr(now, note.changedAt)}`,
    )
    .join("\n");
}

export interface StatisticRow {
  sides: number;
  rolls: readonly number[];
}

/** Counts of every face per die size; null when nothing was rolled. */
export function statisticsToStr(rows: readonly StatisticRow[]): string | null {
  const counts = new Map<number, Map<number, number>>();
  for (const row of rows) {
    const counter = counts.get(row.sides) ?? new Map<number, number>();
    counts.set(row.sides, counter);
    for (const roll of row.rolls) counter.set(roll, (counter.get(roll) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  return [...counts.entries()]
    .sort(([a], [b]) => a - b)
    .map(([sides, counter]) => {
      let text = `W${sides}:\n`;
      for (let i = 1; i <= sides; i++) text += `${rjust(i, 2)} -> ${counter.get(i) ?? 0}\n`;
      return text;
    })
    .join("\n\n");
}
