import type { CheckKind } from "./checks/parse.ts";

export type RollType = CheckKind | "DiceRoll" | "HitZone";

export interface RollRecord {
  rollType: RollType;
  rolls: number[];
  sides: number;
}
