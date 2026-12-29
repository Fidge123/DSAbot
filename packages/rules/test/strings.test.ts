import { describe, expect, test } from "vitest";
import { alignLeft, alignRight, charLength } from "../src/strings.ts";

describe("strings", () => {
  test("alignment counts code points", () => {
    expect(alignRight("ä", 3)).toBe("  ä");
    expect(alignLeft("😀", 3)).toBe("😀  ");
    expect(alignRight("toolong", 3)).toBe("toolong");
  });

  test("charLength counts code points", () => {
    expect(charLength("äö😀")).toBe(3);
  });
});
