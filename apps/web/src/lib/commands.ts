import type { SlashCommand } from "@dsabot/db";

export interface Check {
  attributes: number[];
  skill: number;
  modifier: number;
  fpModifier: number;
  comment: string;
}

export const NEW_CHECK: Check = { attributes: [12, 12, 12], skill: 0, modifier: 0, fpModifier: 0, comment: "" };

export interface Cumulative extends Check {
  tries: number;
  time: number;
  unit: string;
}

export interface ValueCheck {
  command: string;
  value: number;
  modifier: number;
  shield: boolean;
  againstRanged: boolean;
  comment: string;
}

export interface Note {
  name: string;
  add: boolean;
  value: number;
  /** Empty for the own note with the name, if there is one, else the group note. */
  access: string;
  remove: boolean;
  show: boolean;
}

/** The command as Discord writes it, to paste it there. */
export function slashText({ name, options }: SlashCommand): string {
  const given = Object.entries(options).filter(([, value]) => value != null);
  return [`/${name}`, ...given.map(([key, value]) => `${key}:${value === true ? "True" : value}`)].join(" ");
}

export function talentprobe(check: Check, force: boolean): SlashCommand {
  return { name: "talent", options: { ...checkOptions(check), erzwingen: force || undefined } };
}

export function zauber(check: Check): SlashCommand {
  return { name: "zauber", options: checkOptions(check) };
}

export function valueCheck({ command, value, modifier, shield, againstRanged, comment }: ValueCheck): SlashCommand {
  return {
    name: command,
    options: {
      wert: value,
      modifikator: modifier || 0,
      schild: (command === "pa" && shield) || undefined,
      fernkampf: ((command === "pa" || command === "aw") && againstRanged) || undefined,
      kommentar: comment.trim() || undefined,
    },
  };
}

export function sammelprobe(check: Cumulative): SlashCommand {
  const { tries, time, unit } = check;
  return { name: "sammelprobe", options: { versuche: tries, zeit: time, einheit: unit, ...checkOptions(check) } };
}

export function schips(reroll: boolean[]): SlashCommand {
  return { name: "schips", options: { würfel: reroll.map((r) => (r ? "r" : "k")).join("") } };
}

export function trefferzone(humanoid: boolean, size: string): SlashCommand {
  return { name: "trefferzone", options: { art: humanoid ? "Humanoid" : "Kreatur", größe: size } };
}

export function begabung(incompetent: boolean, die: number): SlashCommand {
  return incompetent ? { name: "unfähig", options: {} } : { name: "begabung", options: { würfel: die } };
}

export function notiz({ name, add, value, access, remove, show }: Note): SlashCommand {
  if (show) return { name: "notiz zeigen", options: { suche: name } };
  if (remove) return { name: "notiz löschen", options: { name, art: access === "Gruppe" ? access : undefined } };
  return { name: add ? "notiz ändern" : "notiz setzen", options: { name, wert: value, art: access || undefined } };
}

export function repeat(retry: boolean): SlashCommand {
  return { name: retry ? "retry" : "repeat", options: {} };
}

export function wiki(search: string): SlashCommand {
  return { name: "wiki", options: { suche: search } };
}

function checkOptions({ attributes, skill, modifier, fpModifier, comment }: Check): SlashCommand["options"] {
  return {
    eigenschaften: attributes.join(","),
    fw: skill,
    modifikator: modifier || 0,
    "fp-modifikator": fpModifier || undefined,
    kommentar: comment.trim() || undefined,
  };
}
