import type { RollRecord } from "../records.ts";
import { alignLeft, alignRight } from "../strings.ts";
import { type CheckState, type CumulativeRun, type Round, showsRoutine } from "./check.ts";
import { formatColumns, formatDice } from "./dice.ts";
import {
  diffs,
  eav,
  isImpossible,
  ql,
  routineSkillPoints,
  type SkillOutcome,
  singleVerdict,
  skillOutcome,
} from "./evaluate.ts";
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

function formatDiffs(values: readonly number[]): string {
  return values.map((diff) => alignRight(diff === 0 ? "" : diff, 4)).join("");
}

function signed(modifierFP: number): string {
  return `${modifierFP < 0 ? "-" : "+"} ${Math.abs(modifierFP)}`;
}

function formatPoints(points: number, modifierFP: number): string {
  return modifierFP === 0 ? `${points} FP` : `${points} FP ${signed(modifierFP)} = ${points + modifierFP} FP`;
}

function skillLines({ sr, modifierFP }: SkillSpec, { verdict, skillPoints, ql }: SkillOutcome): string {
  if (verdict === "passed") return `${formatPoints(skillPoints, modifierFP)}\nBestanden mit QS ${ql}`;
  const points = `${skillPoints} FP\n`;
  if (verdict === "critical") {
    return `${points}Kritischer Erfolg! Es zählt der doppelte FW: ${formatPoints(2 * sr, modifierFP)} = QS ${ql}`;
  }
  const unused = modifierFP === 0 ? "" : `\n(${signed(modifierFP)} FP zählen nur bei gelungener Probe)`;
  if (verdict === "failed") return `${points}Nicht bestanden${unused}`;
  return `${points}Patzer!${skillPoints < 0 ? "" : " - Automatisch nicht bestanden"}${unused}`;
}

function roundText(spec: CumulativeSpec, { eav: values, dice, outcome }: Round): string {
  if (!outcome) return `Probe nicht möglich  EEW${formatColumns(values)}`;
  const { skillPoints, verdict, ql } = outcome;
  const result = {
    critical: `Kritischer Erfolg! QS${ql / 2} verdoppelt = QS${ql}`,
    botch: "Patzer!",
    failed: "Nicht bestanden",
    passed: `QS${ql}`,
  }[verdict];
  const bonus = ql > 0 && spec.modifierFP !== 0 ? ` ${signed(spec.modifierFP)}` : "";
  return `EEW${formatColumns(values)}  Würfel${formatDice(dice)}  FW${spec.sr}${formatDiffs(diffs(values, dice))}=${alignRight(skillPoints, 2)}FP${bonus}  ${result}`;
}

function renderCumulative(spec: CumulativeSpec, run: CumulativeRun): Rendered {
  let text = ` ${spec.comment}\n${FENCE}py`;
  text += run.rounds.map((round, i) => `\nRunde ${alignRight(i + 1, 2)}: ${roundText(spec, round)}`).join("");
  if (run.totalQl < 6) text += "\n\nProbe fehlgeschlagen";
  else if (run.totalQl < 10) text += "\n\nTeilerfolg";
  else text += "\n\nProbe erfolgreich";
  text += ` nach ${run.roundsPlayed} ${run.roundsPlayed === 1 ? "Runde" : "Runden"} (${spec.time * run.roundsPlayed}${spec.unit})\n${FENCE}`;
  const records = run.rounds.flatMap((round) =>
    round.outcome ? [{ rollType: spec.kind, rolls: [...round.dice.rolls], sides: 20 }] : [],
  );
  return { text, records };
}

export function renderCheck(state: CheckState): Rendered {
  if (state.run !== null) return renderCumulative(state.spec, state.run);
  const { spec, dice } = state;
  if (spec.kind === "SkillCheck" && showsRoutine(state)) {
    const points = routineSkillPoints(spec.sr);
    const result = `Routineprobe: ${formatPoints(points, spec.modifierFP)} = QS ${ql(points + spec.modifierFP)}`;
    return { text: block(spec.comment, result), records: [] };
  }
  const values = eav(spec.attributes, state.modifier);
  if (isImpossible(values)) {
    return { text: block(spec.comment, `EEW:${formatColumns(values)}\nProbe nicht möglich`), records: [] };
  }
  const records = [{ rollType: spec.kind, rolls: [...dice.rolls], sides: 20 }];
  if (spec.kind === "SkillCheck") {
    const lines = [
      `EEW:    ${formatColumns(values)}`,
      `Würfel: ${formatDice(dice)}`,
      `FW ${alignLeft(spec.sr, 5)}${formatDiffs(diffs(values, dice))} = ${skillLines(spec, skillOutcome(spec, values, dice))}`,
    ];
    return { text: block(spec.comment, lines.join("\n")), records };
  }
  const verdict = singleVerdict(spec, values, dice);
  return {
    text: block(spec.comment, `EEW:   ${formatColumns(values)}\nWürfel:${formatDice(dice)}\n${GENERIC_TEXT[verdict]}`),
    records,
  };
}
