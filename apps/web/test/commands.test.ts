import { describe, expect, it } from "vitest";
import { begabung, notiz, sammelprobe, schips, slashText, talentprobe } from "../src/lib/commands.ts";

const check = { attributes: [12, 13, 14] as [number, number, number], skill: 0, modifier: 0, fpModifier: 0, comment: " " };

describe("commands", () => {
  it("leaves out modifiers of 0 and an empty comment, but not a skill of 0", () => {
    expect(slashText(talentprobe(check, false))).toBe("/probe eigenschaften:12,13,14 fw:0");
  });

  it("writes every option", () => {
    const full = { ...check, skill: 4, modifier: -2, fpModifier: 1, comment: "Klettern am Berg" };
    expect(slashText(talentprobe(full, true))).toBe(
      "/probe eigenschaften:12,13,14 fw:4 modifikator:-2 fp-modifikator:1 kommentar:Klettern am Berg erzwingen:True",
    );
    expect(slashText(sammelprobe({ ...check, tries: 5, time: 2, unit: "h" }))).toBe(
      "/sammelprobe versuche:5 zeit:2 einheit:h eigenschaften:12,13,14 fw:0",
    );
    expect(slashText(schips([true, false, true]))).toBe("/schips würfel:rkr");
    expect(slashText(begabung(true, 2))).toBe("/unfähig");
  });

  it("prefers the list of notes over deleting one", () => {
    const note = { name: "Gold", add: true, value: -3, remove: false, list: false };
    expect(slashText(notiz(note))).toBe("/notiz ändern name:Gold wert:-3");
    expect(slashText(notiz({ ...note, remove: true }))).toBe("/notiz löschen name:Gold");
    expect(slashText(notiz({ ...note, remove: true, list: true }))).toBe("/notiz liste");
  });
});
