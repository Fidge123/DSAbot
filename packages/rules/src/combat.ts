import { type CheckState, showsImpossible } from "./checks/check.ts";
import { verdict } from "./checks/evaluate.ts";

export type CriticalTable = "attack" | "meleeDefense" | "rangedDefense";
export type BotchTable = "meleeAttack" | "rangedAttack" | "defense" | "shieldDefense";
export type CombatTable = CriticalTable | BotchTable;

/** The tables for the critical successes and botches of an attack or defense. */
export interface Combat {
  critical: CriticalTable;
  botch: BotchTable;
}

export interface CombatResult {
  effect: string;
  /** Null for an unconfirmed critical success, which has no table. */
  table: CombatTable | null;
}

const CRITICAL_EFFECTS: Record<CriticalTable, string> = {
  attack: "Verteidigung des Gegners halbiert, TP verdoppelt",
  meleeDefense: "Sofortiger Passierschlag gegen den Gegner",
  rangedDefense: "Nächste Verteidigung in dieser KR ohne den Abzug von -3",
};
const UNCONFIRMED_EFFECTS: Record<CriticalTable, string | null> = {
  attack: "Verteidigung des Gegners halbiert",
  meleeDefense: null,
  rangedDefense: "Nächste Verteidigung in dieser KR nur um -2 statt -3 erschwert",
};

/** Null for a check that is no attack or defense or has no special effect. */
export function combatResult(check: CheckState): CombatResult | null {
  if (check.kind !== "AttributeCheck" || !check.combat || showsImpossible(check)) return null;
  const { critical, botch } = check.combat;
  switch (verdict(check)) {
    case "critical":
      return { effect: CRITICAL_EFFECTS[critical], table: critical };
    case "botch":
      return { effect: "1W6+2 SP", table: botch };
    case "unconfirmedCritical": {
      const effect = UNCONFIRMED_EFFECTS[critical];
      return effect === null ? null : { effect, table: null };
    }
    default:
      return null;
  }
}
