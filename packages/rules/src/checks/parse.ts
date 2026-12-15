import { calc, noDice, toInteger } from "../math.ts";
import { trim } from "../strings.ts";

export type CheckKind = "GenericCheck" | "AttributeCheck" | "SkillCheck" | "CumulativeCheck";

interface BaseSpec {
  attributes: number[];
  modifier: number;
  comment: string;
}

export interface GenericSpec extends BaseSpec {
  kind: "GenericCheck" | "AttributeCheck";
}

export interface SkillSpec extends BaseSpec {
  kind: "SkillCheck";
  sr: number;
  modifierFP: number;
  /** Written as "force …", which skips the routine check. */
  forcePrefix: boolean;
}

export interface CumulativeSpec extends Omit<SkillSpec, "kind"> {
  kind: "CumulativeCheck";
  tries: number;
  time: number;
  unit: string;
}

export type CheckSpec = GenericSpec | SkillSpec | CumulativeSpec;

const END = String.raw`(?=\n?$)`;
const MODIFIER = String.raw`(?<modifier>( *[+\-] *[0-9]+)*)`;
const MODIFIER_FP = String.raw`(?<modifierFP>( *[+\-] *[0-9]+FP)*)`;
const COMMENT = String.raw`( (?<comment>[^\n]*?))?`;

const SEPARATOR = "(?:, ?| )";
const GENERIC = new RegExp(
  `^!? ?(?<attributes>[0-9]+(?:${SEPARATOR}[0-9]+)*${SEPARATOR}?) ?${MODIFIER}${COMMENT}${END}`,
  "iu",
);
const ATTRIBUTE = new RegExp(String.raw`^!? ?(?<attributes>[0-9]+) ?${MODIFIER}( (?<comment>[^0-9][^\n]*?))?${END}`, "iu");
const SKILL = new RegExp(
  `^!? ?(?<force>f(?:orce)? )?(?<attributes>[0-9]+(?:${SEPARATOR}[0-9]+){2}${SEPARATOR}?) ?(?:@ ?(?<SR>[0-9]+)) ?${MODIFIER}${MODIFIER_FP}${COMMENT}${END}`,
  "iu",
);
const CUMULATIVE = new RegExp(
  String.raw`^!? ?(?<force>f(?:orce)? )?S(ammelprobe)? ?(?<tries>[0-9]+) ?[x* ] ?(?<time>[0-9]+) ?(?<unit>[\p{L}\p{N}_]+) ?` +
    `(?<attributes>[0-9]+(?:${SEPARATOR}[0-9]+){2}${SEPARATOR}?) ?(?:@ ?(?<SR>[0-9]+)) ?${MODIFIER}${MODIFIER_FP}${COMMENT}${END}`,
  "iu",
);

const MAX_ATTRIBUTES = 10;
const MAX_ATTRIBUTE = 100;
const MAX_TRIES = 100;

type Groups = Record<string, string | undefined>;

function sum(text: string | undefined): number {
  return toInteger(calc(text || "0", noDice).value);
}

function attributes(groups: Groups): number[] {
  return trim(groups.attributes ?? "", ", ")
    .split(/[, ]+/)
    .map((part) => Number(part));
}

function base(groups: Groups): BaseSpec {
  return {
    attributes: attributes(groups),
    modifier: sum(groups.modifier),
    comment: trim(groups.comment ?? ""),
  };
}

function skill(groups: Groups): Omit<SkillSpec, "kind"> {
  return {
    ...base(groups),
    sr: Number(groups.SR),
    modifierFP: sum((groups.modifierFP ?? "").replaceAll("FP", "")),
    forcePrefix: groups.force !== undefined,
  };
}

function parseAny(message: string): CheckSpec | null {
  let groups = CUMULATIVE.exec(message)?.groups;
  if (groups) {
    const { tries, time, unit } = groups;
    return { kind: "CumulativeCheck", ...skill(groups), tries: Number(tries), time: Number(time), unit: unit ?? "" };
  }
  groups = SKILL.exec(message)?.groups;
  if (groups) return { kind: "SkillCheck", ...skill(groups) };
  groups = ATTRIBUTE.exec(message)?.groups;
  if (groups) return { kind: "AttributeCheck", ...base(groups) };
  groups = GENERIC.exec(message)?.groups;
  return groups ? { kind: "GenericCheck", ...base(groups) } : null;
}

function refusal(spec: CheckSpec): string | null {
  if (spec.attributes.length > MAX_ATTRIBUTES) return `Eine Probe hat höchstens ${MAX_ATTRIBUTES} Eigenschaften.`;
  if (spec.attributes.some((value) => value > MAX_ATTRIBUTE))
    return `Eine Eigenschaft hat höchstens den Wert ${MAX_ATTRIBUTE}.`;
  if (spec.kind === "CumulativeCheck" && spec.tries > MAX_TRIES)
    return `Eine Sammelprobe hat höchstens ${MAX_TRIES} Versuche.`;
  return null;
}

export function parseCheck(message: string): CheckSpec | null {
  const spec = parseAny(message);
  return spec && refusal(spec) === null ? spec : null;
}

/** Why a message that reads as a check is not rolled, or null. */
export function refuseCheck(message: string): string | null {
  const spec = parseAny(message);
  return spec && refusal(spec);
}
