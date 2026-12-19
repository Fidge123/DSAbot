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
import { changeNote, NOTE_RANGE, NoteRangeError } from "../notes.ts";
import type { Action, Handler, Request } from "../types.ts";

const FATE = /^(s?chips?|fate) (?<reroll>((r|reroll ?)|(k|keep ?))+)(?=\n?$)/iu;
const APTITUDE = /^(begabung|aptitude) (?<reroll>[1-3])(?=\n?$)/iu;
const INCOMPETENCE = /^(unfaehig|unfähig|incompetence|incompetent)(?=\n?$)/iu;
const RETRY = /^retry/iu;
const REPEAT = /^repeat/iu;
const FORCE = /^force/iu;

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

async function followUp(request: Request, check: CheckState): Promise<CheckState | string | null> {
  const { content, context } = request;
  const { rng } = context;
  const cumulative = check.spec.kind === "CumulativeCheck";
  const fate = FATE.exec(content);
  if (fate) {
    if (cumulative) return " Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt";
    if (isBotch(check.dice)) return " Einsatz von Schips nicht erlaubt";
    // Only a lowercase r rerolls.
    const marks = [...(fate.groups?.reroll ?? "").replace(/reroll ?/giu, "r").replace(/keep ?/giu, "k")];
    const rerolls = marks.flatMap((mark, i) => (mark === "r" ? [i] : []));
    if (rerolls.some((i) => i >= check.dice.rolls.length)) return tooFewDice(check);
    try {
      if (!(await spendSchip(request))) return " Keine Schips übrig!";
    } catch (error) {
      if (error instanceof NoteRangeError) return ` ${NOTE_RANGE}`;
      throw error;
    }
    return rerolls.reduce((state, i) => reroll(state, i, rng), check);
  }
  const aptitude = APTITUDE.exec(content);
  if (aptitude) {
    if (cumulative) return " Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt";
    if (isBotch(check.dice)) return " Einsatz von Begabung nicht erlaubt";
    const i = Number(aptitude.groups?.reroll) - 1;
    if (i >= check.dice.rolls.length) return tooFewDice(check);
    return reroll(check, i, rng, true);
  }
  if (INCOMPETENCE.test(content)) {
    if (cumulative) return " Einsatz von Unfähig bei Sammelproben (bisher) nicht unterstützt";
    return reroll(check, incompetentDie(check), rng);
  }
  if (RETRY.test(content)) return retry(check, rng);
  if (REPEAT.test(content)) return repeat(check, rng);
  if (FORCE.test(content) && (check.spec.kind === "SkillCheck" || cumulative)) return force(check);
  return null;
}

function actions(state: CheckState): Action[] {
  if (showsRoutine(state)) return [{ kind: "force" }];
  const failed = failedDice(state);
  return failed ? [{ kind: "schips", rolls: [...state.dice.rolls], failed }] : [];
}

export function checks(): Handler {
  const lastCheck = new Map<string, CheckState>();
  return async (request) => {
    const { author, content, context } = request;
    let state = createCheck(content, context.rng);
    if (state && "error" in state) return { send: [`${author.mention} ${state.error}`] };
    if (!state) {
      const last = lastCheck.get(author.id);
      if (!last) return null;
      const next = await followUp(request, last);
      if (next === null) return null;
      if (typeof next === "string") return { send: [author.mention + next] };
      state = next;
    }
    lastCheck.set(author.id, state);
    const { text, records } = renderCheck(state);
    return { send: [author.mention + text], rolls: records, actions: actions(state) };
  };
}
