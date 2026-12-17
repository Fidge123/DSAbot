import { DEFAULT_BASE } from "../src/parse.ts";

const breadcrumb = (path: string[]) =>
  `<div class="mod_breadcrumb"><ul>${["DSA Regel-Wiki", ...path].map((item) => `<li>${item}</li>`).join('<li class="sep">›</li>')}</ul></div>`;

export const page = (path: string[], main: string) =>
  `<html><head><title>${path.at(-1)} - DSA Regel-Wiki</title></head><body>${breadcrumb(path)}<div id="main">${main}</div></body></html>`;

export const sitemap = (...urls: string[]) => `<urlset>${urls.map((url) => `<url><loc>${url}</loc></url>`).join("")}</urlset>`;

export const RULE = `${DEFAULT_BASE}hammerschlag.html`;
export const INDEX = `${DEFAULT_BASE}zauberauswahl.html`;
export const SPELL = `${DEFAULT_BASE}zauber.html?zauber=Kleiner+Funkenflug`;

export const rule = (value = "erschwert") =>
  page(
    ["Sonderfertigkeiten", "Hammerschlag"],
    `<h1>Hammerschlag</h1>
    <p><strong>Regel:</strong> Die Attacke wird ${value}.<br>#<em>Stufe I:</em> leicht<br>#<em>Stufe II:</em> schwer</p>
    <h4><strong>Vor</strong>aussetzungen</h4>
    <table><tr><th>Name</th><th>TP</th><th>RW</th></tr><tr><td>Hammer</td><td>1W6+4</td><td></td></tr></table>
    <table><tr><th>Art</th><th>Wert</th><th>Kultur</th></tr><tr><td>Gruppe</td></tr><tr><td>A</td><td>1</td><td>X</td></tr></table>`,
  );

export const index = page(
  ["Magie", "Zauberauswahl"],
  `<a href="zauber.html?zauber=Kleiner%20Funkenflug#oben">Funkenflug</a>
  <a href="${SPELL}">Funkenflug</a>
  <a href="https://example.org/zauber.html?zauber=Fremd">Fremd</a>
  <a href="hammerschlag.html">Hammerschlag</a>`,
);

export const spell = page(
  ["Magie", "Zauber"],
  `<p><style>.grid {}</style><title>Zauber: Funkenflug</title></p>
  <div class="grid"><div class="header">Funkenflug</div><div class="body">
    <div class="spalte1">Probe:</div><div>MU/KL/IN</div>
    <div class="spalte1">Wirkung:</div><div><p>Funken fliegen.</p><p>Es brennt.</p></div>
    <div class="line_separator"></div>
    <div class="body_einzeln"><div class="headline"><h1>Erweiterungen</h1></div></div>
    <div>#<i>Heller Funke</i> (FW 8, 1 AP):</div><div>Es leuchtet.</div>
  </div></div>`,
);
