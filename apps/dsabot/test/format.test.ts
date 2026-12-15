import { describe, expect, test } from "vitest";
import { formatAge, formatStatistics } from "../src/bot/format.ts";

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

const rolled = (sides: number, rolls: number[]) => rolls.map((roll) => ({ sides, roll, count: 1 }));

describe("formatStatistics", () => {
  test("lists every face of the d6 and the d20", () => {
    expect(formatStatistics(rolled(6, [2, 2, 6]))).toBe("W6:\n 1 -> 0\n 2 -> 2\n 3 -> 0\n 4 -> 0\n 5 -> 0\n 6 -> 1\n");
    expect(formatStatistics(rolled(20, [5]))?.split("\n")).toHaveLength(22);
  });

  test("sums up other dice by throws, median and average", () => {
    const rows = [...rolled(100, [10, 90, 51]), { sides: 100, roll: 2, count: 1 }, ...rolled(3, [3])];
    expect(formatStatistics(rows)).toBe(
      "W3: 1 Wurf, Median 3, Durchschnitt 3\nW100: 4 Würfe, Median 30,5, Durchschnitt 38,3\n",
    );
    expect(
      formatStatistics([
        { sides: 4, roll: 1, count: 3 },
        { sides: 4, roll: 4, count: 1 },
      ]),
    ).toBe("W4: 4 Würfe, Median 1, Durchschnitt 1,8\n");
  });

  test("works for dice of any size", () => {
    expect(formatStatistics(rolled(2_000_000_000, [7, 8, 1_999_999_999]))).toBe(
      "W2000000000: 3 Würfe, Median 8, Durchschnitt 666666671,3\n",
    );
  });

  test("lists the d6 and d20 first, then the other dice", () => {
    expect(formatStatistics([])).toBeNull();
    expect(formatStatistics([...rolled(4, [1]), ...rolled(6, [3])])).toBe(
      "W6:\n 1 -> 0\n 2 -> 0\n 3 -> 1\n 4 -> 0\n 5 -> 0\n 6 -> 0\n\n\nW4: 1 Wurf, Median 1, Durchschnitt 1\n",
    );
  });
});
