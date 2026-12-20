export interface Check {
  force: boolean;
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
  operator: "->" | "=";
  value: number;
  remove: boolean;
  list: boolean;
}

export function talentprobe(check: Check): string {
  return join(check.force && "force", checkTerms(check));
}

export function sammelprobe(check: Cumulative): string {
  return join(check.force && "force", `S${check.tries}x${check.time}${check.unit}`, checkTerms(check));
}

export function schips(reroll: boolean[]): string {
  return `schips ${reroll.map((r) => (r ? "r" : "k")).join("")}`;
}

export function hitzone(humanoid: boolean, size: string): string {
  return `hitzone ${humanoid ? "humanoid" : "kreatur"} ${size}`;
}

export function begabung(incompetent: boolean, die: number): string {
  return incompetent ? "unfähig" : `begabung ${die}`;
}

export function note({ name, operator, value, remove, list }: Note): string {
  const id = name.trim().replaceAll(" ", "_");
  if (remove) return `delete note ${id}`;
  if (list) return "notes";
  return `note:${id}${operator}${value}`;
}

export function repeat(retry: boolean): string {
  return retry ? "retry" : "repeat";
}

export function wiki(search: string): string {
  return `wiki ${search}`;
}

function checkTerms({ attributes, skill, modifier, fpModifier, comment }: Check): string {
  return join(`${attributes.join(",")} @ ${skill}`, signed(modifier), fpModifier && `${signed(fpModifier)}FP`, comment.trim());
}

function signed(n: number): string {
  if (n > 0) return `+${n}`;
  if (n < 0) return `${n}`;
  return "";
}

function join(...parts: (string | false | 0)[]): string {
  return parts.filter(Boolean).join(" ");
}
