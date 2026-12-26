import { DEFAULT_BASE } from "../src/parse.ts";

const breadcrumb = (path: string[]) =>
  `<div class="mod_breadcrumb"><ul>${["DSA Regel-Wiki", ...path].map((item) => `<li>${item}</li>`).join('<li class="sep">›</li>')}</ul></div>`;

export const page = (path: string[], main: string) =>
  `<html><head><base href="${DEFAULT_BASE}"><title>${path.at(-1)} - DSA Regel-Wiki</title></head><body>${breadcrumb(path)}<div id="main">${main}</div></body></html>`;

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
    <table><tr><th>Art</th><th>Wert</th><th>Kultur</th></tr><tr><td>Gruppe</td></tr><tr><td>A</td><td>1</td><td>X</td></tr></table>
    <p><strong>Publikation(en):</strong></p><p>Grundbuch (2. Auflage), Seite 250<br>Hammerbuch, Seite 7 f.</p><p><strong>Errata:</strong></p><p>Grundbuch: Wert korrigiert</p>`,
  );

export const index = page(
  ["Magie", "Zauberauswahl"],
  `<a href="zauber.html?zauber=Kleiner%20Funkenflug#oben">Funkenflug</a>
  <a href="${SPELL}">Funkenflug</a>
  <a href="https://example.org/zauber.html?zauber=Fremd">Fremd</a>
  <a href="hammerschlag.html">Hammerschlag</a>`,
);

export const spell = (kosten = "8 AsP", probe = "MU/KL/IN") =>
  page(
    ["Magie", "Zauber"],
    `<p><style>.grid {}</style><title>Zauber: Funkenflug</title></p>
    <div class="grid"><div class="header">Funkenflug</div><div class="body">
      <div class="spalte1">Probe: </div><div>${probe}</div>
      <div class="spalte1">Wirkung:</div><div><p>Funken fliegen.</p><p>Es brennt.</p></div>
      <div class="spalte1">AsP-Kosten:</div><div>${kosten}</div>
      <div class="spalte1">Zielkategorie:</div><div>Wesen, Objekte (klein, leicht)</div>
      <div class="spalte1">Steigerungsfaktor:</div><div>B</div>
      <div class="body_einzeln">Zaubererweiterungen</div>
      <div>#<i>Heller Funke</i> (FW 8, 1 AP):</div><div>Es leuchtet.</div>
      <div class="line_separator"></div>
      <div class="spalte1">Publikation(en):</div>
      <div><a href="https://example.org/1">Grundbuch</a>, Seite 12<br><a href="https://example.org/2">Funkenbuch</a>, Seite 3<br></div>
    </div></div>`,
  );

export const POISON = `${DEFAULT_BASE}gift_tier/funkenkaefergift.html`;

export const poison = (stufe = "3") =>
  page(
    ["Gifte und Krankheiten", "Gifte", "Tierische Gifte", "Funkenkäfergift"],
    `<div class="ce_text block"><h2>Funkenkäfergift</h2>
    <p>Das Gift ist kumulativ.</p>
    <p><strong>Stufe:</strong> ${stufe}<br><strong>Art</strong>: Waffengift, tierisch</p>
    <p><strong>Widerstand:</strong> Zähigkeit</p>
    <p><strong>Wirkung:</strong> 1W6 SP / 1W3 SP</p>
    <ul><li><strong>Stufe 1–3:</strong> Es kribbelt.</li></ul>
    <p><strong>Beginn:</strong> sofort</p>
    <p><strong>Kosten:</strong> 50 Silbertaler</p>
    <table><tr><td>➤ <strong>Weitere Informationen:</strong></td><td><a href="Gifte.html">Gifte</a></td></tr></table></div>
    <div class="ce_text block"><p><strong>Publikation(en):</strong><br>Käferbuch, Seite 12</p></div>`,
  );

export const CREATURE = `${DEFAULT_BASE}Best_Funkenwolf.html`;

export const creature = (lep = "30 (60)") =>
  page(
    ["Bestiarium", "Tiere", "Funkenwolf"],
    `<div class="ce_text block"><h1>Funkenwolf</h1>
    <p><strong>Gewicht:</strong> 40 Stein</p>
    <p><strong>MU</strong> 14 <strong>KL</strong> 10(t) <strong>IN</strong> 13 <strong>CH</strong> 12</p>
    <p><strong>FF</strong> 11 <strong>GE</strong> 14 <strong>KO</strong> 13 <strong>KK</strong> 12</p>
    <p><strong>LeP*</strong> ${lep} <strong>AsP</strong> – <strong>KaP</strong> – <strong>INI</strong> 14+1W6</p>
    <p><strong>AW</strong> 7<strong> SK</strong> –1 <strong>ZK</strong> 0 <strong>GS</strong> 1.200/6 (in der Luft / an Land)</p>
    <p><strong>Biss: AT</strong> 13 <strong>TP</strong> 1W6+3 <strong>RW</strong> kurz <strong>RS/BE 1/0</strong></p>
    <p><strong>Waffenlos:</strong> AT 10 PA 5 TP 1W6 RW kurz <strong>Funkenhauch:</strong> <strong>FK</strong> 12, <strong>LZ</strong> 1 <strong>SP</strong> 2W6 <strong>RW</strong> 5/10/15</p>
    <p><strong>Aktionen:</strong> 1</p>
    <p><strong>Zauber*:</strong> Funkenflug 12</p>
    <p><strong>Liturgien:</strong> Glutsegen 4</p>
    <p><strong>Vorteile/Nachteile:</strong> Glutsinn</p><p><strong>Sonderfertigkeiten:</strong> Funkenhieb</p>
    <p><strong>Zusätzliche Vorteile:</strong> kann glühen</p>
    <p><strong>Typus:</strong> Tier, nicht humanoid</p><p><strong>Kampfverhalten:</strong> glüht</p><p><strong>Flucht:</strong> bei Regen</p>
    <p>Jagd: –2</p>
    <p><strong>Tierkunde (Ungeheuer)</strong></p>
    <p>\uE000 <strong>QS 1:</strong> Er glüht.<br>• QS 2: Er glüht im<br>Dunkeln.<br>• QS 3+: Er glüht nie.</p>
    <p><strong>Sonderregeln:</strong></p>
    <p>Funkenflug: Der Wolf sprüht Funken.</p>
    <p><strong>Beiname:</strong> Glutpelz</p>
    <p><strong>Publikation(en):</strong><br>Wolfsbuch, Seite 7</p></div>`,
  );

export const BOTCH = `${DEFAULT_BASE}Opt_Funken-Patzertabelle.html`;

export const botch = (path = ["Regeln", "Optionale Regeln", "Funken-Patzertabelle"]) =>
  page(
    path,
    `<div class="ce_text block"><p>Statt 1W6 SP kann diese Tabelle benutzt werden.</p></div>
    <div class="ce_table block"><table><thead><tr><th>Ergebnis (2W6)</th><th>Auswirkung</th></tr></thead><tbody>
    <tr><th scope="row">2 Funken verloren</th><td>Die Funken erlöschen.<br>Sie glimmen nicht mehr.</td></tr>
    <tr><th scope="row">3 Funkenregen</th><td>Es regnet Funken.</td></tr>
    <tr><th scope="row">4</th><td>Nichts passiert.</td></tr>
    </tbody></table></div>
    <div class="ce_text block"><p>Durch diese Regel wird das Spiel komplexer.</p>
    <p><strong>Funken verloren (1W20)</strong><br>1-10) Die Funken sind weg.<br>11-20): Die Funken glimmen<br>noch.</p>
    <p><strong>Funkenregen (1W20)</strong></p><p>1-20) nochmal würfeln</p>
    <p><strong>Publikation(en):</strong><br>Funkenbuch, Seite 3</p></div>`,
  );
