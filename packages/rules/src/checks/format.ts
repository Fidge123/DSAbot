import type { RollRecord } from "../records.ts";
import { type CheckState, type CumulativeCheck, type Round, showsRoutine } from "./check.ts";
import type { Dice } from "./dice.ts";
import { diffs, eav, isImpossible, ql, type SkillOutcome, skillOutcome, verdict } from "./evaluate.ts";
import type { CumulativeSpec, SkillSpec } from "./parse.ts";

export interface Rendered {
  text: string;
  records: RollRecord[];
}

const FENCE = "```";

const GENERIC_TEXT = {
  critical: "Kritischer Erfolg!",
  botch: "Patzer!",
  passed: "Bestanden",
  failed: "Nicht bestanden",
  unconfirmedCritical: "Unbestätigter kritischer Erfolg",
  unconfirmedBotch: "Unbestätigter Patzer",
};

function block(comment: string, lines: string): string {
  return ` ${comment}\n${FENCE}py\n${lines}\n${FENCE}`;
}

function record({ kind }: CheckState, { rolls }: Dice): RollRecord {
  return { rollType: kind, rolls, sides: 20 };
}

function formatColumns(values: (number | string)[]): string {
  return values.map((value) => String(value).padStart(4)).join("");
}

function formatDice({ rolls, confirmation }: Dice): string {
  return formatColumns(rolls) + (confirmation === undefined ? "" : ` --> ${confirmation}`);
}

function formatDiffs(eav: number[], dice: Dice): string {
  return formatColumns(diffs(eav, dice).map((diff) => diff || ""));
}

function signed(modifierFP: number): string {
  return `${modifierFP < 0 ? "-" : "+"} ${Math.abs(modifierFP)}`;
}

function formatPoints(points: number, modifierFP: number): string {
  return modifierFP === 0 ? `${points} FP` : `${points} FP ${signed(modifierFP)} = ${points + modifierFP} FP`;
}

function skillLines({ modifierFP }: SkillSpec, { verdict, skillPoints, ql }: SkillOutcome): string {
  if (ql > 0) {
    const critical = verdict === "critical" ? "Kritischer Erfolg! " : "";
    return `${formatPoints(skillPoints, modifierFP)}\n${critical}Bestanden mit QS ${ql}`;
  }
  const automatic = verdict === "botch" && skillPoints >= 0 ? " - Automatisch nicht bestanden" : "";
  const unused = modifierFP === 0 ? "" : `\n(${signed(modifierFP)} FP nur bei gelungener Probe)`;
  return `${skillPoints} FP\n${GENERIC_TEXT[verdict]}${automatic}${unused}`;
}

function roundText(spec: CumulativeSpec, { eav: values, dice, outcome }: Round): string {
  if (!outcome) return `Probe nicht möglich  EEW${formatColumns(values)}`;
  const { skillPoints, verdict, ql } = outcome;
  const critical = `Kritischer Erfolg! QS${ql / 2} verdoppelt = QS${ql}`;
  const result = { ...GENERIC_TEXT, critical, passed: `QS${ql}` }[verdict];
  const bonus = ql > 0 && spec.modifierFP !== 0 ? ` ${signed(spec.modifierFP)}` : "";
  return `EEW${formatColumns(values)}  Würfel${formatDice(dice)}  FW${spec.sr}${formatDiffs(values, dice)}=${String(skillPoints).padStart(2)}FP${bonus}  ${result}`;
}

function renderCumulative(check: CumulativeCheck): Rendered {
  const { comment, rounds, roundsPlayed, totalQl, time, unit } = check;
  const lines = rounds.map((round, i) => `Runde ${String(i + 1).padStart(2)}: ${roundText(check, round)}\n`).join("");
  let result = "Probe erfolgreich";
  if (totalQl < 10) result = "Teilerfolg";
  if (totalQl < 6) result = "Probe fehlgeschlagen";
  const played = `${roundsPlayed} ${roundsPlayed === 1 ? "Runde" : "Runden"} (${time * roundsPlayed}${unit})`;
  const records = rounds.flatMap(({ dice, outcome }) => (outcome ? [record(check, dice)] : []));
  return { text: block(comment, `${lines}\n${result} nach ${played}`), records };
}

export function renderCheck(check: CheckState): Rendered {
  if (check.kind === "CumulativeCheck") return renderCumulative(check);
  const { comment, dice } = check;
  if (check.kind === "SkillCheck" && showsRoutine(check)) {
    const points = Math.ceil(check.sr / 2);
    const result = `Routineprobe: ${formatPoints(points, check.modifierFP)} = QS ${ql(points + check.modifierFP)}`;
    return { text: block(comment, result), records: [] };
  }
  const values = eav(check);
  if (isImpossible(values)) {
    return { text: block(comment, `EEW:${formatColumns(values)}\nProbe nicht möglich`), records: [] };
  }
  const records = [record(check, dice)];
  if (check.kind === "SkillCheck") {
    const lines = [
      `EEW:    ${formatColumns(values)}`,
      `Würfel: ${formatDice(dice)}`,
      `FW ${String(check.sr).padEnd(5)}${formatDiffs(values, dice)} = ${skillLines(check, skillOutcome(check, values, dice))}`,
    ];
    return { text: block(comment, lines.join("\n")), records };
  }
  const lines = `EEW:   ${formatColumns(values)}\nWürfel:${formatDice(dice)}\n${GENERIC_TEXT[verdict(check)]}`;
  return { text: block(comment, lines), records };
}
