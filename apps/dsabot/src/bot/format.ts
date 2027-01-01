import { accessOf, type Note, type StatisticCount } from "@dsabot/db";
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

/** Shortens the name to fit, as the rest tells apart notes with the same name. */
export function noteLabel(note: Note, maxLength = Number.POSITIVE_INFINITY): string {
  const access = accessOf(note);
  const kind = access === "group" ? "Gruppe" : `${access === "public" ? "öffentlich" : "privat"}, ${note.ownerName}`;
  return `${note.key.slice(0, maxLength - kind.length - 3)} (${kind})`;
}

export function formatNotes(notes: readonly Note[], now: Date): string {
  const label = ({ key, ownerName }: Note) => (ownerName ? `${key} (${ownerName})` : key);
  const labelWidth = Math.max(...notes.map((note) => charLength(label(note))));
  const valueWidth = Math.max(...notes.map((note) => String(note.value).length));
  return notes
    .map(
      (note) =>
        `${label(note)}${" ".repeat(labelWidth - charLength(label(note)))}  ${String(note.value).padStart(valueWidth)}      -- ${formatAge(now, note.changedAt)}`,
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
  const total = counts.reduce((sum, { count }) => sum + count, 0);
  const at = (index: number) => {
    let seen = 0;
    for (const { roll, count } of counts) {
      seen += count;
      if (seen > index) return roll;
    }
    return 0;
  };
  const median = (at((total - 1) / 2) + at(total / 2)) / 2;
  const average = counts.reduce((sum, { roll, count }) => sum + roll * count, 0) / total;
  const throws = `${total} ${total === 1 ? "Wurf" : "Würfe"}`;
  return `W${sides}: ${throws}, Median ${decimal(median)}, Durchschnitt ${decimal(average)}\n`;
}

/** The rows are sorted by sides and roll. */
export function formatStatistics(rows: readonly StatisticCount[]): string | null {
  const dice = [...Map.groupBy(rows, ({ sides }) => sides)];
  const lists = dice.filter(([sides]) => FULL_LIST.has(sides)).map(([sides, counts]) => fullList(sides, counts));
  const summaries = dice.filter(([sides]) => !FULL_LIST.has(sides)).map(([sides, counts]) => summary(sides, counts));
  return [...lists, summaries.join("")].filter(Boolean).join("\n\n") || null;
}
