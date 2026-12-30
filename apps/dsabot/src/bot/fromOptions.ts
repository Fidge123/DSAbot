import type { SlashCommand } from "@dsabot/db";
import type { Combat } from "@dsabot/rules";
import type { Command, NoteAccess } from "./command.ts";
import { rerolls } from "./parseText.ts";

export const CATEGORIES = { Humanoid: "humanoid", Kreatur: "nonHumanoid" } as const;
export const SIZES = { klein: "s", mittel: "m", groß: "l", riesig: "xl" } as const;

export const NOTE_ACCESS: Record<string, NoteAccess> = { Gruppe: "group", Öffentlich: "public", Privat: "private" };

export function noteName(name: string): string {
  return name.trim().replace(/[^\p{L}\p{N}_#.]/gu, "_");
}

/** Null for options that make no sense. */
export function fromOptions({ name, options }: SlashCommand): Command | null {
  const text = (key: string) => String(options[key] ?? "").trim();
  const number = (key: string) => Number(options[key] ?? 0);
  const note = noteName(text("name"));

  const base = { modifier: number("modifikator"), comment: text("kommentar") };

  const attributeCheck = (label = "", combat?: Combat): Command => {
    const comment = `${label} ${base.comment}`.trim();
    return { kind: "check", spec: { ...base, kind: "AttributeCheck", attributes: [number("wert")], comment, combat } };
  };

  const skill = (forced: boolean) => {
    const attributes = text("eigenschaften")
      .split(/[\s,;./|]+/)
      .filter(Boolean);
    if (attributes.length !== 3 || attributes.some((value) => !/^\d+$/.test(value))) return null;
    return { ...base, attributes: attributes.map(Number), sr: number("fw"), modifierFP: number("fp-modifikator"), forced };
  };

  const skillCheck = (forced: boolean): Command | null => {
    const spec = skill(forced);
    return spec && { kind: "check", spec: { kind: "SkillCheck", ...spec } };
  };

  const defense: Combat = {
    critical: options.fernkampf === true ? "rangedDefense" : "meleeDefense",
    botch: options.schild === true ? "shieldDefense" : "defense",
  };

  switch (name) {
    case "w":
      return { kind: "roll", text: text("wurf") };
    case "talent":
      return skillCheck(options.erzwingen === true);
    case "zauber":
      return skillCheck(true);
    case "sammelprobe": {
      const spec = skill(false);
      const rounds = { tries: number("versuche"), time: number("zeit"), unit: text("einheit") };
      return spec && { kind: "check", spec: { kind: "CumulativeCheck", ...spec, ...rounds } };
    }
    case "eigenschaft":
      return attributeCheck();
    case "at":
      return attributeCheck("Attacke", { critical: "attack", botch: "meleeAttack" });
    case "fk":
      return attributeCheck("Fernkampf", { critical: "attack", botch: "rangedAttack" });
    case "pa":
      return attributeCheck("Parade", defense);
    case "aw":
      return attributeCheck("Ausweichen", defense);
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
    case "notiz setzen": {
      const access = NOTE_ACCESS[text("art")];
      if (!note || (options.art !== undefined && !access)) return null;
      return { kind: "setNote", name: note, value: BigInt(number("wert")), add: false, access };
    }
    case "notiz ändern":
      return note ? { kind: "setNote", name: note, value: BigInt(number("wert")), add: true } : null;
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
