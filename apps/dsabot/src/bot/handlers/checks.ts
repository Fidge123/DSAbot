import {
  type CheckState,
  createCheck,
  failedDice,
  force,
  incompetentDie,
  isBotch,
  renderCheck,
  repeat,
  reroll,
  retry,
  showsRoutine,
} from "@dsabot/rules";
import type { CheckCommand, FollowUp } from "../command.ts";
import { changeNote, NOTE_RANGE, NoteRangeError } from "../notes.ts";
import type { Action, Answer, Request } from "../types.ts";

const ROUTINE = " Eine Routineprobe hat keine Würfel. Force würfelt sie aus.";

function tooFewDice(check: CheckState): string {
  return ` Die Probe hat nur ${check.dice.rolls.length} Würfel.`;
}

async function spendSchip(request: Request): Promise<boolean> {
  const { author, server, context } = request;
  const key = `schips_${author.tag}`;
  const note = (await context.store.getNote(key, server)) ?? (await changeNote(request, key, 3n, { add: false }));
  if (note.value === 0n) return false;
  await changeNote(request, key, -1n, { add: true });
  return true;
}

async function followUp(command: FollowUp, check: CheckState, request: Request): Promise<CheckState | string | null> {
  const { rng } = request.context;
  const cumulative = check.spec.kind === "CumulativeCheck";
  switch (command.kind) {
    case "schips": {
      const { reroll: dice } = command;
      if (cumulative) return " Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt";
      if (showsRoutine(check)) return ROUTINE;
      if (isBotch(check.dice)) return " Einsatz von Schips nicht erlaubt";
      if (dice.length === 0) return " Du hast keinen Würfel zum Neuwürfeln gewählt.";
      if (dice.some((i) => i >= check.dice.rolls.length)) return tooFewDice(check);
      try {
        if (!(await spendSchip(request))) return " Keine Schips übrig!";
      } catch (error) {
        if (error instanceof NoteRangeError) return ` ${NOTE_RANGE}`;
        throw error;
      }
      return dice.reduce((state, i) => reroll(state, i, rng), check);
    }
    case "begabung":
      if (cumulative) return " Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt";
      if (showsRoutine(check)) return ROUTINE;
      if (isBotch(check.dice)) return " Einsatz von Begabung nicht erlaubt";
      if (command.die > check.dice.rolls.length) return tooFewDice(check);
      return reroll(check, command.die - 1, rng, true);
    case "unfähig":
      if (cumulative) return " Einsatz von Unfähig bei Sammelproben (bisher) nicht unterstützt";
      if (showsRoutine(check)) return ROUTINE;
      return reroll(check, incompetentDie(check), rng);
    case "retry":
      return retry(check, rng);
    case "repeat":
      return repeat(check, rng);
    case "force":
      return check.spec.kind === "SkillCheck" || cumulative ? force(check) : null;
  }
}

function actions(state: CheckState): Action[] {
  if (showsRoutine(state)) return [{ kind: "force" }];
  const failed = failedDice(state);
  return failed ? [{ kind: "schips", rolls: [...state.dice.rolls], failed }] : [];
}

/** Rolls checks and changes each author's last one, without an answer when there is none. */
export function checks() {
  const lastCheck = new Map<string, CheckState>();
  return async (command: CheckCommand, request: Request): Promise<Answer> => {
    const { author, context } = request;
    const last = lastCheck.get(author.id);
    let state: CheckState | string | null = null;
    if (command.kind === "check") {
      const check = createCheck(command.spec, context.rng);
      state = "error" in check ? ` ${check.error}` : check;
    } else if (last) {
      state = await followUp(command, last, request);
    }
    if (state === null) return { send: [] };
    if (typeof state === "string") return { send: [author.mention + state] };
    lastCheck.set(author.id, state);
    const { text, records } = renderCheck(state);
    return { send: [author.mention + text], rolls: records, actions: actions(state) };
  };
}
