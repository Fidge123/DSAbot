import type { CheckSpec } from "./checks/parse.ts";

export interface RollRecord {
  rollType: CheckSpec["kind"] | "DiceRoll" | "HitZone";
  rolls: number[];
  sides: number;
}
