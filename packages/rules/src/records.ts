import type { CheckSpec } from "./checks/parse.ts";

export interface RollRecord {
  rollType: CheckSpec["kind"] | "DiceRoll" | "CombatTable" | "HitZone";
  rolls: number[];
  sides: number;
}
