import type { Note, StatisticCount } from "@dsabot/db";
import { charLength } from "./messages.ts";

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

export function formatNotes(notes: readonly Note[], now: Date): string | null {
  if (notes.length === 0) return null;
  const keyWidth = Math.max(...notes.map((note) => charLength(note.key)));
  const valueWidth = Math.max(...notes.map((note) => String(note.value).length));
  return notes
    .map(
      (note) =>
        `${note.key}${" ".repeat(keyWidth - charLength(note.key))}  ${String(note.value).padStart(valueWidth)}      -- ${formatAge(now, note.changedAt)}`,
    )
    .join("\n");
}

const FULL_LIST = new Set([6, 20]);

function decimal(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}

function fullList(sides: number, counts: readonly StatisticCount[]): string {
  let text = `W${sides}:\n`;
  for (let i = 1; i <= sides; i++) {
    const count = counts.find(({ roll }) => roll === i)?.count ?? 0;
    text += `${String(i).padStart(2)} -> ${count}\n`;
  }
  return text;
}

function summary(sides: number, counts: readonly StatisticCount[]): string {
  const rolls = counts.flatMap(({ roll, count }) => Array<number>(count).fill(roll));
  const at = (index: number) => rolls[Math.floor(index)] ?? 0;
  const median = (at((rolls.length - 1) / 2) + at(rolls.length / 2)) / 2;
  const average = rolls.reduce((sum, roll) => sum + roll, 0) / rolls.length;
  const throws = `${rolls.length} ${rolls.length === 1 ? "Wurf" : "Würfe"}`;
  return `W${sides}: ${throws}, Median ${decimal(median)}, Durchschnitt ${decimal(average)}\n`;
}

/** The rows are sorted by sides and roll. */
export function formatStatistics(rows: readonly StatisticCount[]): string | null {
  const dice = [...Map.groupBy(rows, ({ sides }) => sides)];
  const lists = dice.filter(([sides]) => FULL_LIST.has(sides)).map(([sides, counts]) => fullList(sides, counts));
  const summaries = dice.filter(([sides]) => !FULL_LIST.has(sides)).map(([sides, counts]) => summary(sides, counts));
  return [...lists, summaries.join("")].filter(Boolean).join("\n\n") || null;
}
