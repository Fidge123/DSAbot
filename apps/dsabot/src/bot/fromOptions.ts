import type { SlashCommand } from "@dsabot/db";
import type { Command } from "./command.ts";
import { rerolls } from "./parseText.ts";

export const CATEGORIES = { Humanoid: "humanoid", Kreatur: "nonHumanoid" } as const;
export const SIZES = { klein: "s", mittel: "m", groß: "l", riesig: "xl" } as const;

export function noteName(name: string): string {
  return name.trim().replace(/[^\p{L}\p{N}_#.]/gu, "_");
}

/** Null for options that make no sense. */
export function fromOptions({ name, options }: SlashCommand): Command | null {
  const text = (key: string) => String(options[key] ?? "").trim();
  const number = (key: string) => Number(options[key] ?? 0);
  const note = noteName(text("name"));

  const check = (): Command | null => {
    const attributes = text("eigenschaften")
      .split(/[\s,;./|]+/)
      .filter(Boolean);
    if (attributes.length === 0 || attributes.some((value) => !/^\d+$/.test(value))) return null;
    const base = { attributes: attributes.map(Number), modifier: number("modifikator"), comment: text("kommentar") };
    const sr = number("fw");
    if (attributes.length !== 3) {
      if (name === "sammelprobe" || sr !== 0) return null;
      return { kind: "check", spec: { kind: attributes.length === 1 ? "AttributeCheck" : "GenericCheck", ...base } };
    }
    const skill = { ...base, sr, modifierFP: number("fp-modifikator"), forced: options.erzwingen === true };
    if (name === "probe") return { kind: "check", spec: { kind: "SkillCheck", ...skill } };
    const rounds = { tries: number("versuche"), time: number("zeit"), unit: text("einheit") };
    return { kind: "check", spec: { kind: "CumulativeCheck", ...skill, ...rounds } };
  };

  switch (name) {
    case "w":
      return { kind: "roll", text: text("wurf") };
    case "probe":
    case "sammelprobe":
      return check();
    case "schips": {
      const marks = text("würfel").replace(/[\s,]/g, "");
      return /^[rk]+$/i.test(marks) ? { kind: "schips", reroll: rerolls(marks) } : null;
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
      return note ? { kind: "note", name: note } : null;
    case "notiz löschen":
      return note ? { kind: "deleteNote", name: note } : null;
    case "notiz setzen":
    case "notiz ändern":
      return note ? { kind: "setNote", name: note, value: BigInt(number("wert")), add: name === "notiz ändern" } : null;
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
