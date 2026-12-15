import { expect, test } from "vitest";
import { codeBlocks } from "../src/bot/messages.ts";

test("a short table is one message", () => {
  expect(codeBlocks("<@1>", "W6:\n 1 -> 2\n")).toEqual(["<@1>\n```W6:\n 1 -> 2\n```"]);
});

test("a long table is split between lines into code blocks of up to 2000 characters", () => {
  const lines = Array.from({ length: 120 }, (_, i) => `W${i + 1000}: 3 Würfe, Median 8, Durchschnitt 666,3`);
  const table = `W6:\n 1 -> 0\n\n\n${lines.join("\n")}\n`;
  const messages = codeBlocks("<@1>", table);
  expect(messages.length).toBeGreaterThan(1);
  expect(messages.every((message) => [...message].length <= 2000)).toBe(true);
  expect(messages[0]?.startsWith("<@1>\n```W6:\n")).toBe(true);
  expect(messages.every((message, i) => message.startsWith(i === 0 ? "<@1>\n```" : "```W") && message.endsWith("```"))).toBe(
    true,
  );
  const body = messages.map((message, i) => message.slice(i === 0 ? "<@1>\n```".length : 3, -3)).join("\n");
  expect(body).toBe(table);
});

test("a later code block does not start with blank lines", () => {
  const first = "x".repeat(1989);
  expect(codeBlocks("<@1>", `${first}\n\n\nW4: 1 Wurf\n`)).toEqual([`<@1>\n\`\`\`${first}\`\`\``, "```W4: 1 Wurf\n```"]);
});

test("a line longer than a message is split into pieces", () => {
  const messages = codeBlocks("<@1>", `${"k".repeat(4000)} 5`);
  expect(messages.every((message) => [...message].length <= 2000)).toBe(true);
  expect(messages.map((message, i) => message.slice(i === 0 ? 8 : 3, -3)).join("")).toBe(`${"k".repeat(4000)} 5`);
});
