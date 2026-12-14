// Checks against attributes, ported from bot/checks/.
// Rendering keeps the side effects of the Python __str__ methods: it records the rolls for the statistics,
// a routine check forgets a forced roll, and a cumulative check rolls its rounds while it renders.

import { calc, noDice } from "../math.ts";
import { int, ljust, rjust, strip } from "../py.ts";
import type { Rng } from "../rng.ts";
import { CheckRolls, formatAttributes } from "./rolls.ts";

/** Receives the dice of every rendered check, like save_check in bot/stats.py. */
export type RollRecorder = (rollType: string, rolls: number[], sides: number) => void;

export type CheckKind = "GenericCheck" | "AttributeCheck" | "SkillCheck" | "CumulativeCheck";

/** Python's `$` without MULTILINE also matches before a final newline. */
const END = String.raw`(?=\n?$)`;
const MODIFIER = String.raw`(?<modifier>( *[+\-] *[0-9]+)*)`;
const MODIFIER_FP = String.raw`(?<modifierFP>( *[+\-] *[0-9]+FP)*)`;
const COMMENT = String.raw`( (?<comment>[^\n]*?))?`;

const GENERIC = new RegExp(String.raw`^!? ?(?<attributes>(?:[0-9]+,? ?)+) ?${MODIFIER}${COMMENT}${END}`, "iu");
const ATTRIBUTE = new RegExp(String.raw`^!? ?(?<attributes>[0-9]+) ?${MODIFIER}( (?<comment>[^0-9][^\n]*?))?${END}`, "iu");
const SKILL = new RegExp(
  String.raw`^!? ?(?<force>f(?:orce)? )?(?<attributes>(?:[0-9]+,? ?){3}) ?(?:@ ?(?<SR>[0-9]+)) ?${MODIFIER}${MODIFIER_FP}${COMMENT}${END}`,
  "iu",
);
const CUMULATIVE = new RegExp(
  String.raw`^!? ?(?<force>f(?:orce)? )?S(ammelprobe)? ?(?<tries>[0-9]+) ?[x* ] ?(?<time>[0-9]+) ?(?<unit>[\p{L}\p{N}_]+) ?` +
    String.raw`(?<attributes>(?:[0-9]+,? ?){3}) ?(?:@ ?(?<SR>[0-9]+)) ?${MODIFIER}${MODIFIER_FP}${COMMENT}${END}`,
  "iu",
);

function parseAttributes(text: string): number[] {
  return strip(text, ", ")
    .split(/[, ]+/)
    .map((part) => Number(part));
}

function parseModifier(text: string | undefined): number {
  return int(calc(text || "0", noDice).value);
}

interface GenericData {
  attributes: number[];
  modifier: number;
  comment: string;
}

export class GenericCheck {
  readonly kind: CheckKind = "GenericCheck";
  attributes: number[];
  modifier: number;
  readonly comment: string;
  /** Effective attribute values: attributes plus modifier. */
  eav!: number[];
  rolls!: CheckRolls;
  rng: Rng;

  constructor(data: GenericData, rng: Rng) {
    this.attributes = data.attributes;
    this.modifier = data.modifier;
    this.comment = data.comment;
    this.rng = rng;
    this.recalculate();
  }

  static parseGeneric(match: RegExpExecArray): GenericData {
    const groups = match.groups ?? {};
    return {
      attributes: parseAttributes(groups.attributes ?? ""),
      modifier: parseModifier(groups.modifier),
      comment: strip(groups.comment ?? ""),
    };
  }

  impossible(): boolean {
    return this.eav.some((eav) => eav <= 0);
  }

  recalculate(): void {
    this.genericRecalculate();
  }

  protected genericRecalculate(): void {
    this.eav = this.attributes.map((attribute) => attribute + this.modifier);
    this.rolls = new CheckRolls(this.attributes.length, this.rng);
  }

  render(record: RollRecorder): string {
    return this.genericRender(record);
  }

  protected genericRender(record: RollRecorder): string {
    if (this.impossible()) return this.impossibleText();
    record(this.kind, [...this.rolls.rolls], 20);
    return this.responseText(this.result());
  }

  protected impossibleText(): string {
    return ` ${this.comment}\n\`\`\`py\nEEW:${formatAttributes(this.eav)}\nProbe nicht möglich\n\`\`\``;
  }

  protected responseText(result: string): string {
    return ` ${this.comment}\n\`\`\`py\nEEW:   ${formatAttributes(this.eav)}\nWürfel:${this.rolls}\n${result}\n\`\`\``;
  }

  protected allPassed(): boolean {
    return this.rolls.rolls.every((roll, i) => i >= this.eav.length || roll <= (this.eav[i] as number));
  }

  result(): string {
    if (this.rolls.criticalSuccess) return "Kritischer Erfolg!";
    if (this.rolls.botch) return "Patzer!";
    return this.allPassed() ? "Bestanden" : "Nicht bestanden";
  }
}

export class AttributeCheck extends GenericCheck {
  override readonly kind: CheckKind = "AttributeCheck";

  override result(): string {
    const confirmation = this.rolls.confirmationRoll;
    const eav = this.eav[0] as number;
    // Python reads confirmation_roll, which a reroll after a plain roll never sets: AttributeError.
    const confirmed = () => {
      if (confirmation === undefined) throw new TypeError("'CheckRolls' object has no attribute 'confirmation_roll'");
      return confirmation;
    };
    if (this.rolls.criticalSuccess && confirmed() <= eav) return "Kritischer Erfolg!";
    if (this.rolls.criticalSuccess) return "Unbestätigter kritischer Erfolg";
    if (this.rolls.botch && confirmed() > eav) return "Patzer!";
    if (this.rolls.botch) return "Unbestätigter Patzer";
    return this.allPassed() ? "Bestanden" : "Nicht bestanden";
  }
}

interface SkillData extends GenericData {
  sr: number;
  modifierFP: number;
  force: boolean;
}

export class SkillCheck extends GenericCheck {
  override readonly kind: CheckKind = "SkillCheck";
  readonly sr: number;
  readonly modifierFP: number;
  /** The `force` prefix of the message. */
  readonly forcePrefix: boolean;
  /** Set by a Force reply; a routine check that renders clears it. */
  forced = false;

  constructor(data: SkillData, rng: Rng) {
    super(data, rng);
    this.sr = data.sr;
    this.modifierFP = data.modifierFP;
    this.forcePrefix = data.force;
  }

  static parseSkill(match: RegExpExecArray): SkillData {
    const groups = match.groups ?? {};
    return {
      ...GenericCheck.parseGeneric(match),
      sr: Number(groups.SR),
      modifierFP: int(calc((groups.modifierFP ?? "").replaceAll("FP", "") || "0", noDice).value),
      force: groups.force !== undefined,
    };
  }

  get diffs(): number[] {
    const count = Math.min(this.eav.length, this.rolls.length);
    const diffs: number[] = [];
    for (let i = 0; i < count; i++) diffs.push(Math.min((this.eav[i] as number) - (this.rolls.rolls[i] as number), 0));
    return diffs;
  }

  get skillPoints(): number {
    return this.sr + this.diffs.reduce((sum, diff) => sum + diff, 0) + this.modifierFP;
  }

  get routine(): boolean {
    return this.attributes.every((attribute) => attribute >= 13) && this.sr >= 10 + 3 * -this.modifier;
  }

  force(): void {
    this.forced = true;
  }

  ql(skillPoints: number): number {
    return Math.min(Math.floor(Math.max(skillPoints - 1, 0) / 3) + 1, 6);
  }

  override render(record: RollRecorder): string {
    return this.skillRender(record);
  }

  protected skillRender(record: RollRecorder): string {
    if (this.routine && !this.forced && !this.forcePrefix) {
      this.forced = false;
      const sp = this.sr - Math.floor(this.sr / 2);
      return ` ${this.comment}\n\`\`\`py\nRoutineprobe: ${sp} FP = QS ${this.ql(sp)}\n\`\`\``;
    }
    return this.genericRender(record);
  }

  protected formattedDiffs(): string {
    return this.diffs.map((diff) => rjust(diff === 0 ? "" : diff, 4)).join("");
  }

  protected srWithModifier(): string {
    if (this.modifierFP === 0) return ljust(this.sr, 5);
    const mod = this.modifierFP > 0 ? `+${this.modifierFP}` : String(this.modifierFP);
    return ljust(this.sr, 2) + ljust(mod, 3);
  }

  protected override responseText(result: string): string {
    return (
      ` ${this.comment}\n\`\`\`py\nEEW:    ${formatAttributes(this.eav)}\nWürfel: ${this.rolls}\n` +
      `FW ${this.srWithModifier()}${this.formattedDiffs()} = ${this.skillPoints} FP\n${result}\n\`\`\``
    );
  }

  override result(): string {
    const sp = this.skillPoints;
    if (sp < 0 && this.rolls.criticalSuccess) return "Kritischer Erfolg! - Automatisch bestanden";
    if (sp < 0 && this.rolls.botch) return "Patzer!";
    if (sp < 0) return "Nicht bestanden";
    if (this.rolls.botch) return "Patzer! - Automatisch nicht bestanden";
    if (this.rolls.criticalSuccess) return `Kritischer Erfolg! (QS ${this.ql(sp)})`;
    return `Bestanden mit QS ${this.ql(sp)}`;
  }
}

interface CumulativeData extends SkillData {
  tries: number;
  time: number;
  unit: string;
}

export class CumulativeCheck extends SkillCheck {
  override readonly kind: CheckKind = "CumulativeCheck";
  readonly tries: number;
  readonly time: number;
  readonly unit: string;
  // Set by recalculate(), which the base constructor already calls, so these must not be class fields with initializers.
  declare round: number;
  declare totalQl: number;
  declare initialMod: number | undefined;

  constructor(data: CumulativeData, rng: Rng) {
    super(data, rng);
    this.tries = data.tries;
    this.time = data.time;
    this.unit = data.unit;
    this.initialMod = this.modifier;
  }

  static parseCumulative(match: RegExpExecArray): CumulativeData {
    const groups = match.groups ?? {};
    return {
      ...SkillCheck.parseSkill(match),
      tries: Number(groups.tries),
      time: Number(groups.time),
      unit: groups.unit ?? "",
    };
  }

  override get routine(): boolean {
    return false;
  }

  override recalculate(): void {
    this.round = 0;
    this.totalQl = 0;
    if (this.initialMod !== undefined) this.modifier = this.initialMod;
    this.genericRecalculate();
  }

  override render(record: RollRecorder): string {
    let response = ` ${this.comment}\n\`\`\`py`;
    while (this.totalQl < 10 && this.round < this.tries && this.totalQl >= 0) {
      this.round += 1;
      response += `\nRunde ${rjust(this.round, 2)}: ${this.skillRender(record)}`;
      this.genericRecalculate();
    }
    if (this.totalQl < 6) response += "\n\nProbe fehlgeschlagen";
    else if (this.totalQl < 10) response += "\n\nTeilerfolg";
    else response += "\n\nProbe erfolgreich";
    return `${response} nach ${this.round} Runden (${this.time * this.round}${this.unit})\n\`\`\``;
  }

  protected override impossibleText(): string {
    return `Probe nicht möglich  EEW${formatAttributes(this.eav)}`;
  }

  protected override responseText(result: string): string {
    return `EEW${formatAttributes(this.eav)}  Würfel${this.rolls}  FW${this.sr}${this.formattedDiffs()}=${rjust(this.skillPoints, 2)}FP  ${result}`;
  }

  override result(): string {
    const sp = this.skillPoints;
    if (this.rolls.criticalSuccess) {
      this.totalQl += this.ql(sp) * 2;
      this.modifier = this.initialMod as number;
      return `Kritischer Erfolg! (QS${this.ql(sp) * 2})`;
    }
    if (this.rolls.botch) {
      this.totalQl = -1;
      return "Patzer!";
    }
    if (sp < 0) {
      this.modifier -= 1;
      return "Nicht bestanden";
    }
    this.totalQl += this.ql(sp);
    return `QS${this.ql(sp)}`;
  }
}

export type Check = GenericCheck | AttributeCheck | SkillCheck | CumulativeCheck;

/** Tries the check types in the order of bot/check.py; the first whose pattern matches rolls its dice. */
export function createCheck(message: string, rng: Rng): Check | null {
  let match = CUMULATIVE.exec(message);
  if (match) return new CumulativeCheck(CumulativeCheck.parseCumulative(match), rng);
  match = SKILL.exec(message);
  if (match) return new SkillCheck(SkillCheck.parseSkill(match), rng);
  match = ATTRIBUTE.exec(message);
  if (match) return new AttributeCheck(GenericCheck.parseGeneric(match), rng);
  match = GENERIC.exec(message);
  if (match) return new GenericCheck(GenericCheck.parseGeneric(match), rng);
  return null;
}
