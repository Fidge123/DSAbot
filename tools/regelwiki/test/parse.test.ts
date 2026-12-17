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
      "**Publikation(en):**",
      "Grundbuch (2. Auflage), Seite 250\nHammerbuch, Seite 7 f.",
      "**Errata:**",
      "Grundbuch: Wert korrigiert",
    ].join("\n\n"),
  );
  expect(parsed.html).toContain("<h1>Hammerschlag</h1>");
});

test("reads a dynamic page", () => {
  const parsed = parsePage(spell(), SPELL);
  expect(parsed).toMatchObject({ title: "Funkenflug", parents: ["Magie", "Zauber"] });
  expect(parsed.body).toBe(
    [
      "**Probe:** MU/KL/IN",
      "**Wirkung:** Funken fliegen.",
      "Es brennt.",
      "**AsP-Kosten:** 8 AsP",
      "**Zielkategorie:** Wesen, Objekte (klein, leicht)",
      "**Steigerungsfaktor:** B",
      "**Zaubererweiterungen**",
      "- _Heller Funke_ (FW 8, 1 AP):\nEs leuchtet.",
      "**Publikation(en):** Grundbuch, Seite 12\nFunkenbuch, Seite 3",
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

test("keeps the text of table cells and spell boxes apart and complete", () => {
  const main = `<table><tr><td><p>eins</p><p>zwei</p></td><td>drei</td></tr></table>
    <div class="grid"><div class="header">T</div><div class="body">
      <div class="spalte1">Probe:</div><div class="body_einzeln">Kopf</div>
      <div>Text</div>#Kraft: weniger<br># Ziel: besser
    </div></div>`;
  expect(parsePage(page(["T"], main), `${DEFAULT_BASE}t.html`).body).toBe(
    ["eins zwei: drei", "**Probe:**", "**Kopf**\nText", "- Kraft: weniger", "- Ziel: besser"].join("\n\n"),
  );
});

test("keeps one-column tables, flex rows and literal asterisks as the wiki shows them", () => {
  const main = `<table><tr><td><strong>Kasten</strong></td></tr><tr><td>Erste Zeile<br>Zweite Zeile</td></tr></table>
    <div style="display: flex; gap: 12px;"><a>Zauberer</a><strong>25 AP</strong></div>
    <h4 style="display: flex;">Körper<small>FW</small></h4>
    <p>Wert 7** und *) Fußnote</p>`;
  expect(parsePage(page(["T"], main), `${DEFAULT_BASE}t.html`).body).toBe(
    ["**Kasten**", "Erste Zeile\nZweite Zeile", "Zauberer **25 AP**", "**Körper FW**", "Wert 7\\*\\* und \\*) Fußnote"].join(
      "\n\n",
    ),
  );
});
