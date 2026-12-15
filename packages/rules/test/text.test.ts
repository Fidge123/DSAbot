import { expect, test } from "vitest";
import { formatAge, formatStatistics } from "../src/text.ts";

const now = new Date("2026-01-01T12:00:00Z");

test.each([
  [0, "a few moments ago"],
  [119, "a few moments ago"],
  [120, "2 minutes ago"],
  [3599, "59 minutes ago"],
  [3600, "1 hour ago"],
  [7200, "2 hours ago"],
  [86399, "23 hours ago"],
  [86400, "1 day ago"],
  [97200, "1 day ago"],
  [172799, "1 day ago"],
  [172800, "2 days ago"],
  [1209599, "13 days ago"],
  [1209600, "2 weeks ago"],
  [6047999, "9 weeks ago"],
  [6048000, "2 months ago"],
  [25919999, "9 months ago"],
  [25920000, "a long time ago"],
])("formatAge after %i s is %s", (seconds, text) => {
  expect(formatAge(now, new Date(now.getTime() - seconds * 1000))).toBe(text);
});

test("formatStatistics leaves out dice with more than 1000 sides", () => {
  expect(formatStatistics([{ sides: 2_000_000_000, rolls: [7] }])).toBeNull();
  expect(
    formatStatistics([
      { sides: 2, rolls: [2] },
      { sides: 1001, rolls: [1] },
    ]),
  ).toBe("W2:\n 1 -> 0\n 2 -> 1\n");
});
