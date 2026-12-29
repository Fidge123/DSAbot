export interface SlashCommand {
  /** With the subcommand, such as "notiz setzen". */
  name: string;
  options: Record<string, string | number | boolean | undefined>;
}

export interface Check {
  attributes: [number, number, number];
  skill: number;
  modifier: number;
  fpModifier: number;
  comment: string;
}

export interface Cumulative extends Check {
  tries: number;
  time: number;
  unit: string;
}

export interface Note {
  name: string;
  add: boolean;
  value: number;
  remove: boolean;
  list: boolean;
}

/** The command as Discord writes it, to paste it there. */
export function slashText({ name, options }: SlashCommand): string {
  const given = Object.entries(options).filter(([, value]) => value !== undefined);
  return [`/${name}`, ...given.map(([key, value]) => `${key}:${value === true ? "True" : value}`)].join(" ");
}

export function talentprobe(check: Check, force: boolean): SlashCommand {
  return { name: "probe", options: { ...checkOptions(check), erzwingen: force || undefined } };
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

export function notiz({ name, add, value, remove, list }: Note): SlashCommand {
  if (list) return { name: "notiz liste", options: {} };
  if (remove) return { name: "notiz löschen", options: { name } };
  return { name: add ? "notiz ändern" : "notiz setzen", options: { name, wert: value } };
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
    modifikator: modifier || undefined,
    "fp-modifikator": fpModifier || undefined,
    kommentar: comment.trim() || undefined,
  };
}
