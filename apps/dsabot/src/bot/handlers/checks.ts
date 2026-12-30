import {
  type CheckState,
  combatResult,
  createCheck,
  failedDice,
  force,
  incompetentDie,
  isBotch,
  renderCheck,
  repeat,
  reroll,
  retry,
  showsImpossible,
  showsRoutine,
} from "@dsabot/rules";
import type { CheckCommand, FollowUp, RerollCommand } from "../command.ts";
import type { Action, Answer, Request } from "../types.ts";
import { combatEffect } from "./combat.ts";
import { changeNote } from "./notes.ts";

export const NO_CHECK = "Keine Probe zum Wiederholen gefunden";

const LABELS = { schips: "Schips", begabung: "Begabung", unfähig: "Unfähig" };

/** Takes a Schip from the author's note, or says that none is left. */
async function spendSchip(request: Request): Promise<string | null> {
  const { author, server, context } = request;
  const name = `schips_${author.tag}`;
  const left = (await context.store.getNote(name, server))?.value ?? 3n;
  if (left <= 0n) return "Keine Schips übrig!";
  await changeNote(request, { name, value: left - 1n, add: false });
  return null;
}

/** Rolls dice of the check again, or says why not. */
async function rerollDice(command: RerollCommand, check: CheckState, request: Request): Promise<CheckState | string> {
  const { rng } = request.context;
  const label = LABELS[command.kind];
  if (check.kind === "CumulativeCheck") return `Einsatz von ${label} bei Sammelproben (bisher) nicht unterstützt`;
  if (showsRoutine(check)) return "Das war eine Routineprobe ohne Würfelwurf. Mit Force kannst du sie auswürfeln.";
  if (showsImpossible(check)) return "Die Probe war nicht möglich, es gibt nichts neu zu würfeln.";
  if (command.kind === "unfähig") return reroll(check, incompetentDie(check), rng);
  if (isBotch(check.dice)) return `Einsatz von ${label} nach einem Patzer nicht erlaubt`;
  const dice = command.kind === "schips" ? command.reroll : [command.die - 1];
  const count = check.dice.rolls.length;
  if (dice.length === 0) return "Wähle mindestens einen Würfel zum Neuwürfeln.";
  if (dice.some((i) => i >= count)) return `Die Probe hat nur ${count} Würfel.`;
  if (command.kind === "begabung") return reroll(check, command.die - 1, rng, true);
  return (await spendSchip(request)) ?? dice.reduce((state, i) => reroll(state, i, rng), check);
}

async function followUp(command: FollowUp, check: CheckState, request: Request): Promise<CheckState | string | null> {
  const { rng } = request.context;
  switch (command.kind) {
    case "retry":
      return retry(check, rng);
    case "repeat":
      return repeat(check, rng);
    case "force":
      return force(check);
    default:
      return rerollDice(command, check, request);
  }
}

function actions(state: CheckState): Action[] {
  if (state.kind === "CumulativeCheck") return [];
  if (showsRoutine(state)) return [{ kind: "force" }];
  const failed = failedDice(state);
  return failed ? [{ kind: "schips", rolls: state.dice.rolls, failed }] : [];
}

/** Rolls checks and changes each author's last one. */
export function checks() {
  const lastCheck = new Map<string, CheckState>();
  return async (command: CheckCommand, request: Request): Promise<Answer> => {
    const { author, context } = request;
    const last = lastCheck.get(author.id);
    let state: CheckState | string | null = null;
    if (command.kind === "check") {
      state = createCheck(command.spec, context.rng);
    } else if (last) {
      state = await followUp(command, last, request);
    }
    if (state === null) return { send: [`${author.mention} ${NO_CHECK}`], unclear: true };
    if (typeof state === "string") return { send: [`${author.mention} ${state}`] };
    lastCheck.set(author.id, state);
    const { text, records } = renderCheck(state);
    const result = combatResult(state);
    const effect = result && (await combatEffect(result, request));
    return {
      send: [author.mention + text + (effect ? `\n${effect.text}` : "")],
      rolls: [...records, ...(effect?.rolls ?? [])],
      actions: actions(state),
    };
  };
}
