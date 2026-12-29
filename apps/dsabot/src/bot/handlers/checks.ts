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
  showsImpossible,
  showsRoutine,
} from "@dsabot/rules";
import type { CheckCommand, FollowUp } from "../command.ts";
import { changeNote } from "../notes.ts";
import type { Action, Answer, Request } from "../types.ts";

export const NO_CHECK = "Keine Probe zum Wiederholen gefunden";

const LABELS = { schips: "Schips", begabung: "Begabung", unfähig: "Unfähig" };

/** Why the dice cannot be rerolled, or null if they can. */
function refusal(kind: keyof typeof LABELS, check: CheckState, dice: number[]): string | null {
  const { rolls } = check.dice;
  if (check.spec.kind === "CumulativeCheck") {
    return `Einsatz von ${LABELS[kind]} bei Sammelproben (bisher) nicht unterstützt`;
  }
  if (showsRoutine(check)) return "Das war eine Routineprobe ohne Würfelwurf. Mit Force kannst du sie auswürfeln.";
  if (showsImpossible(check)) return "Die Probe war nicht möglich, es gibt nichts neu zu würfeln.";
  if (kind !== "unfähig" && isBotch(check.dice)) return `Einsatz von ${LABELS[kind]} nach einem Patzer nicht erlaubt`;
  if (dice.length === 0) return "Wähle mindestens einen Würfel zum Neuwürfeln.";
  return dice.some((i) => i >= rolls.length) ? `Die Probe hat nur ${rolls.length} Würfel.` : null;
}

/** Takes a Schip from the author's note, or says that none is left. */
async function spendSchip(request: Request): Promise<string | null> {
  const { author, server, context } = request;
  const name = `schips_${author.tag}`;
  const left = (await context.store.getNote(name, server))?.value ?? 3n;
  if (left <= 0n) return "Keine Schips übrig!";
  await changeNote(request, { name, value: left - 1n, add: false });
  return null;
}

async function followUp(command: FollowUp, check: CheckState, request: Request): Promise<CheckState | string | null> {
  const { rng } = request.context;
  switch (command.kind) {
    case "schips":
      return (
        refusal("schips", check, command.reroll) ??
        (await spendSchip(request)) ??
        command.reroll.reduce((state, i) => reroll(state, i, rng), check)
      );
    case "begabung": {
      const i = command.die - 1;
      return refusal("begabung", check, [i]) ?? reroll(check, i, rng, true);
    }
    case "unfähig": {
      const i = incompetentDie(check);
      return refusal("unfähig", check, [i]) ?? reroll(check, i, rng);
    }
    case "retry":
      return retry(check, rng);
    case "repeat":
      return repeat(check, rng);
    case "force":
      return check.spec.kind === "SkillCheck" || check.spec.kind === "CumulativeCheck" ? force(check) : null;
  }
}

function actions(state: CheckState): Action[] {
  if (showsRoutine(state)) return [{ kind: "force" }];
  const failed = failedDice(state);
  return failed ? [{ kind: "schips", rolls: [...state.dice.rolls], failed }] : [];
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
    return { send: [author.mention + text], rolls: records, actions: actions(state) };
  };
}
