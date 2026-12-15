import { alignLeft, alignRight } from "../strings.ts";
import type { CheckState, CumulativeRun, Round } from "./check.ts";
import { formatColumns, formatDice } from "./dice.ts";
import {
  attributeVerdict,
  diffs,
  eav,
  genericVerdict,
  isImpossible,
  isRoutine,
  ql,
  routineSkillPoints,
  skillPoints,
  skillVerdict,
  type Verdict,
} from "./evaluate.ts";
import type { CheckKind, CumulativeSpec, SkillSpec } from "./parse.ts";

export interface RollRecord {
  rollType: CheckKind;
  rolls: number[];
  sides: number;
}

export interface Rendered {
  text: string;
  /** The rolls shown, for the statistics. */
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

function srWithModifier({ sr, modifierFP }: SkillSpec): string {
  if (modifierFP === 0) return alignLeft(sr, 5);
  return alignLeft(sr, 2) + alignLeft(modifierFP > 0 ? `+${modifierFP}` : String(modifierFP), 3);
}

function skillResult(points: number, verdict: Verdict): string {
  if (verdict === "critical")
    return points < 0 ? "Kritischer Erfolg! - Automatisch bestanden" : `Kritischer Erfolg! (QS ${ql(points)})`;
  if (verdict === "botch") return points < 0 ? "Patzer!" : "Patzer! - Automatisch nicht bestanden";
  return verdict === "failed" ? "Nicht bestanden" : `Bestanden mit QS ${ql(points)}`;
}

function roundText(spec: CumulativeSpec, { eav: values, dice, outcome }: Round): string {
  if (!outcome) return `Probe nicht möglich  EEW${formatColumns(values)}`;
  const { skillPoints: points, verdict } = outcome;
  const result = {
    critical: `Kritischer Erfolg! (QS${ql(points) * 2})`,
    botch: "Patzer!",
    failed: "Nicht bestanden",
    passed: `QS${ql(points)}`,
  }[verdict];
  return `EEW${formatColumns(values)}  Würfel${formatDice(dice)}  FW${spec.sr}${formatDiffs(diffs(values, dice))}=${alignRight(points, 2)}FP  ${result}`;
}

function renderCumulative(spec: CumulativeSpec, run: CumulativeRun): Rendered {
  let text = ` ${spec.comment}\n${FENCE}py`;
  for (const round of run.rounds) text += `\nRunde ${alignRight(round.number, 2)}: ${roundText(spec, round)}`;
  if (run.totalQl < 6) text += "\n\nProbe fehlgeschlagen";
  else if (run.totalQl < 10) text += "\n\nTeilerfolg";
  else text += "\n\nProbe erfolgreich";
  text += ` nach ${run.roundsPlayed} Runden (${spec.time * run.roundsPlayed}${spec.unit})\n${FENCE}`;
  const records = run.rounds.flatMap((round) =>
    round.outcome ? [{ rollType: spec.kind, rolls: [...round.dice.rolls], sides: 20 }] : [],
  );
  return { text, records };
}

export function renderCheck(state: CheckState): Rendered {
  const { spec, dice } = state;
  if (spec.kind === "CumulativeCheck") return renderCumulative(spec, state.run as CumulativeRun);
  if (spec.kind === "SkillCheck" && isRoutine(spec, state.modifier) && !state.forced && !spec.forcePrefix) {
    const points = routineSkillPoints(spec.sr);
    return { text: block(spec.comment, `Routineprobe: ${points} FP = QS ${ql(points)}`), records: [] };
  }
  const values = eav(spec.attributes, state.modifier);
  if (isImpossible(values)) {
    return { text: block(spec.comment, `EEW:${formatColumns(values)}\nProbe nicht möglich`), records: [] };
  }
  const records = [{ rollType: spec.kind, rolls: [...dice.rolls], sides: 20 }];
  if (spec.kind === "SkillCheck") {
    const points = skillPoints(spec, values, dice);
    const lines = [
      `EEW:    ${formatColumns(values)}`,
      `Würfel: ${formatDice(dice)}`,
      `FW ${srWithModifier(spec)}${formatDiffs(diffs(values, dice))} = ${points} FP`,
      skillResult(points, skillVerdict(points, dice)),
    ];
    return { text: block(spec.comment, lines.join("\n")), records };
  }
  const verdict = spec.kind === "AttributeCheck" ? attributeVerdict(values, dice) : genericVerdict(values, dice);
  return {
    text: block(spec.comment, `EEW:   ${formatColumns(values)}\nWürfel:${formatDice(dice)}\n${GENERIC_TEXT[verdict]}`),
    records,
  };
}
