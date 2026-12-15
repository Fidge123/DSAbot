import { expect, test } from "vitest";
import { splitMessage } from "../src/bot/messages.ts";

const length = (text: string) => [...text].length;

test("a reply of up to 2000 characters stays one message", () => {
  const text = `<@1>\n${"x".repeat(1995)}`;
  expect(splitMessage(text)).toEqual([text]);
});

test("a long table is split between lines into code blocks", () => {
  const lines = Array.from({ length: 120 }, (_, i) => `W${i + 1000}: 3 Würfe, Median 8, Durchschnitt 666,3`);
  const table = `W6:\n 1 -> 0\n\n${lines.join("\n")}\n`;
  const messages = splitMessage(`<@1>\n\`\`\`${table}\`\`\``);
  expect(messages.length).toBeGreaterThan(1);
  expect(messages.every((message) => length(message) <= 2000)).toBe(true);
  expect(messages[0]?.startsWith("<@1>\n```W6:\n")).toBe(true);
  expect(messages.slice(1).every((message) => message.startsWith("```\nW1"))).toBe(true);
  expect(messages.every((message) => message.endsWith("```"))).toBe(true);
  const body = messages.map((message, i) => message.slice(i === 0 ? "<@1>\n```".length : 4, -3)).join("");
  expect(body.replaceAll("\n", "")).toBe(table.replaceAll("\n", ""));
});

test("a code block with a language is reopened with it", () => {
  const rounds = Array.from({ length: 40 }, (_, i) => `Runde ${i + 1}: ${"x".repeat(80)}`);
  const messages = splitMessage(`<@1> Sammelprobe\n\`\`\`py\n${rounds.join("\n")}\n\nProbe erfolgreich\n\`\`\``);
  expect(messages).toHaveLength(2);
  expect(messages[0]?.startsWith("<@1> Sammelprobe\n```py\nRunde 1:")).toBe(true);
  expect(messages[0]?.endsWith("\n```")).toBe(true);
  expect(messages[1]?.startsWith("```py\nRunde ")).toBe(true);
  expect(messages[1]?.endsWith("Probe erfolgreich\n```")).toBe(true);
});

test("text outside a code block is not fenced, and blank lines at a cut are left out", () => {
  const first = `${"a".repeat(1000)}\n${"a".repeat(950)}`;
  expect(splitMessage(`${first}\n\n\n${"b".repeat(100)}`)).toEqual([first, "b".repeat(100)]);
});

test("a long line is cut after a space, or anywhere without one", () => {
  const roll = `<@1> Schaden\n2000d6: [${Array(500).fill(6).join(" + ")}]\nErgebnis: **3000**`;
  const messages = splitMessage(roll);
  expect(messages.every((message) => length(message) <= 2000)).toBe(true);
  expect(messages.slice(0, -1).every((message) => message.endsWith("+ ") || message.endsWith("6 "))).toBe(true);
  expect(messages.join("\n").replaceAll(" \n", " ")).toBe(roll);
  expect(splitMessage("k".repeat(4500)).map(length)).toEqual([1968, 1968, 564]);
});
