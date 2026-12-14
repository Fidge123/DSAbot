import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { categories, PageError, parsePage } from "../src/parse.ts";

// Synthetic pages in the layout the wiki had; expected.json is what regelwiki/wiki_links.py made of them.
const page = (name: string) => readFileSync(new URL(`pages/${name}.html`, import.meta.url), "utf8");
const expected = JSON.parse(readFileSync(new URL("pages/expected.json", import.meta.url), "utf8"));

describe("parses like the Python scraper", () => {
  test.each(["spell", "tables", "auswahl"])("%s", (name) => {
    const { url, ...want } = expected[name];
    const { html: _html, ...got } = parsePage(page(name), url);
    expect(got).toEqual(want);
  });

  test("fails where Python raised", () => {
    expect(() => parsePage(page("broken"), expected.broken.url)).toThrow(PageError);
  });

  test("starts from the navigation", () => {
    expect(categories(page("spell"))).toEqual(expected.categories);
  });
});

test("a stored page parses as the fetched one", () => {
  const { url } = expected.spell;
  const fetched = parsePage(page("spell"), url);
  const { html: _html, ...again } = parsePage(fetched.html, url);
  const { html: _fetchedHtml, ...first } = fetched;
  expect(again).toEqual(first);
});

test("the base comes before every link", () => {
  const { children } = parsePage(page("tables"), expected.tables.url, "https://dsa.example/");
  expect(children).toEqual(["https://dsa.example/Langschwert.html"]);
});
