import { describe, expect, test } from "vitest";
import { alignLeft, alignRight, charLength, trim } from "../src/strings.ts";

describe("strings", () => {
  test("trim removes Unicode whitespace and the separators but keeps U+FEFF", () => {
    expect(trim("\x1c a \x85")).toBe("a");
    expect(trim("﻿a")).toBe("﻿a");
    expect(trim(", 1,2, ", ", ")).toBe("1,2");
  });

  test("alignment counts code points", () => {
    expect(alignRight("ä", 3)).toBe("  ä");
    expect(alignLeft("😀", 3)).toBe("😀  ");
    expect(alignRight("toolong", 3)).toBe("toolong");
  });

  test("charLength counts code points", () => {
    expect(charLength("äö😀")).toBe(3);
  });
});
