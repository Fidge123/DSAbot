import { describe, expect, it, test } from "vitest";
import { fromOptions } from "../../dsabot/src/bot/fromOptions.ts";
import {
  begabung,
  notiz,
  repeat,
  sammelprobe,
  schips,
  slashText,
  talentprobe,
  trefferzone,
  valueCheck,
  wiki,
  zauber,
} from "../src/lib/commands.ts";

const check = { attributes: [12, 13, 14], skill: 0, modifier: 0, fpModifier: 0, comment: " " };
const full = { ...check, skill: 4, modifier: -2, fpModifier: 1, comment: "Klettern am Berg" };
const note = { name: "Gold", add: true, value: -3, access: "", remove: false, show: false };

describe("slashText", () => {
  it("leaves out an FP modifier of 0 and an empty comment, but not the options /talent requires", () => {
    expect(slashText(talentprobe(check, false))).toBe("/talent eigenschaften:12,13,14 fw:0 modifikator:0");
  });

  it("writes every option as Discord does", () => {
    expect(slashText(talentprobe(full, true))).toBe(
      "/talent eigenschaften:12,13,14 fw:4 modifikator:-2 fp-modifikator:1 kommentar:Klettern am Berg erzwingen:True",
    );
  });
});

const spec = { attributes: [12, 13, 14], sr: 4, modifier: -2, modifierFP: 1, comment: "Klettern am Berg" };
const rounds = { tries: 5, time: 2, unit: "h" };

test.each([
  [talentprobe(full, true), { kind: "check", spec: { ...spec, kind: "SkillCheck", forced: true } }],
  [zauber(full), { kind: "check", spec: { ...spec, kind: "SkillCheck", forced: true } }],
  [
    sammelprobe({ ...full, ...rounds }),
    { kind: "check", spec: { ...spec, ...rounds, kind: "CumulativeCheck", forced: false } },
  ],
  [schips([true, false, true]), { kind: "schips", reroll: [0, 2] }],
  [begabung(false, 2), { kind: "begabung", die: 2 }],
  [begabung(true, 2), { kind: "unfähig" }],
  [repeat(true), { kind: "retry" }],
  [repeat(false), { kind: "repeat" }],
  [trefferzone(true, "klein"), { kind: "hitZone", size: "s", category: "humanoid" }],
  [trefferzone(false, "riesig"), { kind: "hitZone", size: "xl", category: "nonHumanoid" }],
  [notiz(note), { kind: "setNote", name: "Gold", value: -3n, add: true }],
  [notiz({ ...note, add: false }), { kind: "setNote", name: "Gold", value: -3n, add: false }],
  [
    notiz({ ...note, add: false, access: "Öffentlich" }),
    { kind: "setNote", name: "Gold", value: -3n, add: false, access: "public" },
  ],
  [notiz({ ...note, remove: true }), { kind: "deleteNote", name: "Gold" }],
  [notiz({ ...note, show: true }), { kind: "showNotes", term: "Gold" }],
  [wiki("Ausweichen"), { kind: "wiki", term: "Ausweichen" }],
])("the bot understands %o", (command, understood) => {
  expect(fromOptions(command)).toEqual(understood);
});

test.each([
  ["eigenschaft", "Finte", undefined],
  ["at", "Attacke Finte", { critical: "attack", botch: "meleeAttack" }],
  ["fk", "Fernkampf Finte", { critical: "attack", botch: "rangedAttack" }],
  ["pa", "Parade Finte", { critical: "rangedDefense", botch: "shieldDefense" }],
  ["aw", "Ausweichen Finte", { critical: "rangedDefense", botch: "defense" }],
])("the bot understands /%s", (command, comment, combat) => {
  const spec = { kind: "AttributeCheck", attributes: [14], modifier: -2, comment, combat };
  const check = { command, value: 14, modifier: -2, shield: true, againstRanged: true, comment: "Finte" };
  expect(fromOptions(valueCheck(check))).toEqual({ kind: "check", spec });
});
