import { describe, expect, it } from "vitest";
import { begabung, note, sammelprobe, talentprobe } from "../src/lib/commands.ts";

const check = { force: false, attributes: [12, 13, 14] as [number, number, number], skill: 4, modifier: 0, fpModifier: 0 };

describe("commands", () => {
  it("leaves out modifiers of 0 and an empty comment", () => {
    expect(talentprobe({ ...check, comment: " " })).toBe("12,13,14 @ 4");
  });

  it("writes signed modifiers, FP and the comment", () => {
    expect(talentprobe({ ...check, force: true, modifier: -2, fpModifier: 1, comment: "Klettern" })).toBe(
      "force 12,13,14 @ 4 -2 +1FP Klettern",
    );
    expect(sammelprobe({ ...check, tries: 5, time: 2, unit: "h", modifier: 1, comment: "" })).toBe("S5x2h 12,13,14 @ 4 +1");
  });

  it("names a note without spaces and prefers delete over list", () => {
    expect(note({ name: " Gold Dukaten ", operator: "->", value: -3, remove: false, list: false })).toBe(
      "note:Gold_Dukaten->-3",
    );
    expect(note({ name: "gold", operator: "=", value: 0, remove: true, list: true })).toBe("delete note gold");
  });

  it("writes a single space after begabung", () => {
    expect(begabung(false, 2)).toBe("begabung 2");
    expect(begabung(true, 2)).toBe("unfähig");
  });
});
