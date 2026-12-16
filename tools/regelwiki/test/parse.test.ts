import { expect, test } from "vitest";
import { DEFAULT_BASE, MAX_SECTION, parsePage } from "../src/parse.ts";
import { INDEX, index, page, RULE, rule, SPELL, spell } from "./pages.ts";

test("reads a static page", () => {
  const parsed = parsePage(rule(), RULE);
  expect(parsed).toMatchObject({ title: "Hammerschlag", parents: ["Sonderfertigkeiten"], links: [] });
  expect(parsed.body).toBe(
    [
      "**Regel:** Die Attacke wird erschwert.\n- _Stufe I:_ leicht\n- _Stufe II:_ schwer",
      "**Voraussetzungen**",
      "Name: Hammer\nTP: 1W6+4",
      "**Art | Wert | Kultur**\n**Gruppe**\nA | 1 | X",
    ].join("\n\n"),
  );
  expect(parsed.html).toContain("<h1>Hammerschlag</h1>");
});

test("reads a dynamic page", () => {
  const parsed = parsePage(spell, SPELL);
  expect(parsed).toMatchObject({ title: "Funkenflug", parents: ["Magie", "Zauber"] });
  expect(parsed.body).toBe(
    [
      "**Probe:** MU/KL/IN",
      "**Wirkung:** Funken fliegen.",
      "Es brennt.",
      "**Erweiterungen**",
      "- _Heller Funke_ (FW 8, 1 AP):\nEs leuchtet.",
    ].join("\n\n"),
  );
});

test("collects the links to dynamic pages of the same wiki", () => {
  expect(parsePage(index, INDEX).links).toEqual([SPELL]);
});

test("splits sections that Discord could not send at once", () => {
  const rows = Array.from({ length: 200 }, (_, i) => `<tr><td>Zeile ${i}</td><td>${"Text ".repeat(5)}</td></tr>`);
  const sections = parsePage(page(["T"], `<table>${rows.join("")}</table>`), `${DEFAULT_BASE}t.html`).body.split("\n\n");
  expect(sections.length).toBeGreaterThan(1);
  for (const section of sections) expect(section.length).toBeLessThanOrEqual(MAX_SECTION);
});
