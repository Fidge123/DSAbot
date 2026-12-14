import { expect, test } from "vitest";
import { placeholder } from "../src/index.ts";

test("workspace works", () => {
  expect(placeholder).toBe(1);
});
