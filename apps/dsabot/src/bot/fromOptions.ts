import type { CheckSpec } from "@dsabot/rules";
import type { Command } from "./command.ts";
import { rerolls } from "./parseText.ts";

/** The options of a slash command by their names. */
export type Options = Record<string, string | number | boolean | undefined>;

export const CATEGORIES = { Humanoid: "humanoid", Kreatur: "nonHumanoid" } as const;
export const SIZES = { klein: "s", mittel: "m", groß: "l", riesig: "xl" } as const;

/** The names that text commands can write, too. */
export function noteName(name: string): string {
  return name.trim().replace(/[^\p{L}\p{N}_#.]/gu, "_");
}

/** The command of a slash command, "notiz setzen" for its subcommand setzen, or null for options that make no sense. */
export function fromOptions(name: string, options: Options): Command | null {
  const text = (key: string) => String(options[key] ?? "").trim();
  const number = (key: string) => Number(options[key] ?? 0);
  const note = noteName(text("name")) || null;

  const check = (cumulative: boolean): Command | null => {
    const attributes = text("eigenschaften")
      .split(/[\s,;./|]+/)
      .filter(Boolean);
    if (attributes.length === 0 || attributes.some((value) => !/^\d+$/.test(value))) return null;
    const base = { attributes: attributes.map(Number), modifier: number("modifikator"), comment: text("kommentar") };
    let spec: CheckSpec;
    if (options.fw === undefined) {
      spec = { kind: attributes.length === 1 ? "AttributeCheck" : "GenericCheck", ...base };
    } else {
      if (attributes.length !== 3) return null;
      const skill = { ...base, sr: number("fw"), modifierFP: number("fp-modifikator"), forced: options.erzwingen === true };
      spec = cumulative
        ? { kind: "CumulativeCheck", ...skill, tries: number("versuche"), time: number("zeit"), unit: text("einheit") }
        : { kind: "SkillCheck", ...skill };
    }
    return { kind: "check", spec };
  };

  switch (name) {
    case "w":
      return { kind: "roll", text: text("wurf") };
    case "probe":
      return check(false);
    case "sammelprobe":
      return check(true);
    case "schips": {
      const marks = text("würfel").toLowerCase().replace(/[\s,]/g, "");
      return /^[rk]+$/.test(marks) ? { kind: "schips", reroll: rerolls(marks) } : null;
    }
    case "begabung":
      return { kind: "begabung", die: number("würfel") };
    case "trefferzone": {
      const category = CATEGORIES[text("art") as keyof typeof CATEGORIES];
      const size = SIZES[text("größe") as keyof typeof SIZES];
      return category && size ? { kind: "hitZone", size, category } : null;
    }
    case "notiz liste":
      return { kind: "notes" };
    case "notiz zeigen":
      return note === null ? null : { kind: "note", name: note };
    case "notiz löschen":
      return note === null ? null : { kind: "deleteNote", name: note };
    case "notiz setzen":
    case "notiz ändern":
      return note === null
        ? null
        : { kind: "setNote", name: note, value: BigInt(number("wert")), add: name === "notiz ändern" };
    case "wiki":
      return { kind: "wiki", term: text("suche") };
    case "help":
    case "stats":
    case "unfähig":
    case "retry":
    case "repeat":
      return { kind: name };
    default:
      return null;
  }
}
