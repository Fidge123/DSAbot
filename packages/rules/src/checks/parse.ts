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
/** A single check's comment does not start like a calculation, so "15 + 2d6" is a dice roll. */
const NO_CALCULATION = String.raw`(?![+\-*/] *[0-9(dw])`;

const SEPARATOR = "(?:, ?| )";
const GENERIC = new RegExp(
  String.raw`^!? ?(?<attributes>[0-9]+(?:${SEPARATOR}[0-9]+)*${SEPARATOR}?) ?${MODIFIER}( ${NO_CALCULATION}(?<comment>[^\n]*?))?${END}`,
  "iu",
);
const ATTRIBUTE = new RegExp(
  String.raw`^!? ?(?<attributes>[0-9]+) ?${MODIFIER}( ${NO_CALCULATION}(?<comment>[^0-9][^\n]*?))?${END}`,
  "iu",
);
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
const MAX_VALUE = 100;
const MAX_MODIFIER = 100;
const MAX_TRIES = 100;
const MAX_TIME = 1000;

type Groups = Record<string, string | undefined>;

/** Adds terms like "+ 3" and "-2FP"; a number too long for a double makes the sum infinite or NaN. */
function sum(text: string | undefined): number {
  let total = 0;
  for (const [, sign, digits] of (text ?? "").matchAll(/([+-]) *([0-9]+)/gu))
    total += (sign === "-" ? -1 : 1) * Number(digits);
  return total;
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
    modifierFP: sum(groups.modifierFP),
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

/** Negated, so that NaN is out of range too. */
function outOfRange(value: number, max: number): boolean {
  return !(Math.abs(value) <= max);
}

function refusal(spec: CheckSpec): string | null {
  if (spec.attributes.length > MAX_ATTRIBUTES) return `Eine Probe hat höchstens ${MAX_ATTRIBUTES} Eigenschaften.`;
  if (spec.attributes.some((value) => outOfRange(value, MAX_VALUE))) {
    return `Eine Eigenschaft hat höchstens den Wert ${MAX_VALUE}.`;
  }
  if (outOfRange(spec.modifier, MAX_MODIFIER)) return `Ein Modifikator liegt zwischen -${MAX_MODIFIER} und +${MAX_MODIFIER}.`;
  if (spec.kind !== "SkillCheck" && spec.kind !== "CumulativeCheck") return null;
  if (outOfRange(spec.sr, MAX_VALUE)) return `Ein Fertigkeitswert hat höchstens den Wert ${MAX_VALUE}.`;
  if (outOfRange(spec.modifierFP, MAX_MODIFIER)) {
    return `Ein FP-Modifikator liegt zwischen -${MAX_MODIFIER} und +${MAX_MODIFIER}.`;
  }
  if (spec.kind === "SkillCheck") return null;
  if (outOfRange(spec.tries, MAX_TRIES)) return `Eine Sammelprobe hat höchstens ${MAX_TRIES} Versuche.`;
  if (outOfRange(spec.time, MAX_TIME)) return `Ein Versuch einer Sammelprobe dauert höchstens ${MAX_TIME} Zeiteinheiten.`;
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
