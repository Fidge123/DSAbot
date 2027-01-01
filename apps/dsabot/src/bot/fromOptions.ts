import { MAX_NOTE_NAME, type NoteAccess, noteName, type SlashCommand } from "@dsabot/db";
import type { Combat } from "@dsabot/rules";
import type { Command } from "./command.ts";
import { rerolls } from "./parseText.ts";

export const CATEGORIES = { Humanoid: "humanoid", Kreatur: "nonHumanoid" } as const;
export const SIZES = { klein: "s", mittel: "m", groß: "l", riesig: "xl" } as const;

export const NOTE_ACCESS: Record<string, NoteAccess> = { Gruppe: "group", Öffentlich: "public", Privat: "private" };

const USER_ID = /^\d+$/;
// Names have no colon.
const NOTE_ID = /^id:(\d{1,9})$/;
// Suggestions look like this, and noteName would turn one into the name of another note.
const NOTE_LABEL = / \((Gruppe|(öffentlich|privat), .+)\)$/;

/** Null for options that make no sense. */
export function fromOptions({ name, options }: SlashCommand): Command | null {
  const text = (key: string) => String(options[key] ?? "").trim();
  const number = (key: string) => Number(options[key] ?? 0);

  const noteId = Number(NOTE_ID.exec(text("name"))?.[1] ?? 0);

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
    case "schipsstand zeigen":
    case "schipsstand setzen":
    case "schipsstand ändern": {
      const player = text("spieler") || undefined;
      if (player && !USER_ID.test(player)) return null;
      if (name === "schipsstand zeigen") return { kind: "schipsLeft", player };
      return { kind: "schipsLeft", player, change: { value: number("wert"), add: name === "schipsstand ändern" } };
    }
    case "notiz zeigen":
      return text("suche") ? { kind: "showNotes", term: text("suche") } : null;
    case "notiz setzen":
    case "notiz ändern": {
      if (NOTE_LABEL.test(text("name"))) return { kind: "unpickedNote" };
      const note = noteId || noteName(text("name"));
      const access = NOTE_ACCESS[text("art")];
      if (!note || String(note).length > MAX_NOTE_NAME || (options.art !== undefined && !access)) return null;
      return { kind: "setNote", note, access, value: BigInt(number("wert")), add: name === "notiz ändern" };
    }
    case "notiz löschen":
      return noteId ? { kind: "deleteNote", note: noteId } : { kind: "unpickedNote" };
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
