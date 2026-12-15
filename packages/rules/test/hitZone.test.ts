import { describe, expect, test } from "vitest";
import { hitZoneLines, parseHitZone } from "../src/hitZone.ts";

describe("parseHitZone", () => {
  test.each([
    ["hz s humanoid", "s", "humanoid"],
    ["small human tz", "s", "humanoid"],
    ["klein mensch hitzone", "s", "humanoid"],
    ["trefferzone m non-humanoid", "m", "nonHumanoid"],
    ["hz medium non-human", "m", "nonHumanoid"],
    ["hz mittel wesen", "m", "nonHumanoid"],
    ["kreatur hitzone groß", "l", "nonHumanoid"],
    ["hitzone Groß human", "l", "humanoid"],
    ["hz large Mensch", "l", "humanoid"],
    ["hz l mensch Angriff", "l", "humanoid"],
    ["hz xl wesen", "xl", "nonHumanoid"],
    ["hz huge wesen", "xl", "nonHumanoid"],
    ["riesig KREATUR hz", "xl", "nonHumanoid"],
  ])("%s", (message, size, category) => {
    expect(parseHitZone(message)).toEqual({ size, category });
  });

  test.each(["hz mensch", "hz klein", "klein mensch"])("%s is no hit zone", (message) => {
    expect(parseHitZone(message)).toBeNull();
  });
});

describe("hitZoneLines", () => {
  const zones = (size: "s" | "m" | "l" | "xl", category: "humanoid" | "nonHumanoid") =>
    Array.from({ length: 20 }, (_, i) => hitZoneLines(size, category, i + 1))
      .map((lines, i) => `${i + 1}: ${lines.join(" / ")}`)
      .join("\n");

  test("humanoid zones, sides and wound effects", () => {
    expect(zones("m", "humanoid")).toMatchSnapshot();
  });

  test.each([
    ["s", "humanoid"],
    ["l", "humanoid"],
    ["s", "nonHumanoid"],
    ["m", "nonHumanoid"],
    ["l", "nonHumanoid"],
    ["xl", "nonHumanoid"],
  ] as const)("%s %s", (size, category) => {
    expect(zones(size, category)).toMatchSnapshot();
  });

  test("a huge humanoid has no zones", () => {
    expect(hitZoneLines("xl", "humanoid", 7)).toEqual([]);
  });
});
