import type { CheckKind } from "./checks/parse.ts";

export type RollType = CheckKind | "DiceRoll" | "HitZone";

/** Rolls to keep for the statistics. */
export interface RollRecord {
  rollType: RollType;
  rolls: number[];
  sides: number;
}
