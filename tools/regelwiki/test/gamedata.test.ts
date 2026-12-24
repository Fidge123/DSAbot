import { expect, test } from "vitest";
import { readGameData } from "../src/gamedata.ts";
import { DEFAULT_BASE, parsePage } from "../src/parse.ts";
import { BOTCH, botch, CREATURE, creature, POISON, page, poison, RULE, rule, SPELL, spell } from "./pages.ts";

const read = (url: string, html: string) => {
  const parsed = parsePage(html, url);
  return readGameData(url, parsed.title, parsed.parents, parsed.html);
};

const grid = (title: string, fields: Record<string, string>) =>
  page(
    ["Regeln", title],
    `<div class="grid"><div class="header">${title}</div><div class="body">${Object.entries(fields)
      .map(([label, value]) => `<div class="spalte1">${label}</div><div>${value}</div>`)
      .join("")}</div></div>`,
  );

test("reads a spell with its extensions and publications", () => {
  expect(read(SPELL, spell())).toEqual({
    entry: {
      table: "zauber",
      values: expect.objectContaining({
        art: "zauberspruch",
        probe: ["MU", "KL", "IN"],
        probeModifikator: null,
        wirkung: "Funken fliegen.\n\nEs brennt.",
        aspKostenText: "8 AsP",
        aspKosten: 8,
        kostenModifizierbar: true,
        zielkategorie: ["Wesen", "Objekte (klein, leicht)"],
        merkmal: [],
        steigerungsfaktor: "B",
        reversalis: null,
      }),
      erweiterungen: [{ name: "Heller Funke", fw: 8, ap: 1, text: "Es leuchtet." }],
    },
    publikationen: [
      { buch: "Grundbuch", auflage: null, seite: "12" },
      { buch: "Funkenbuch", auflage: null, seite: "3" },
    ],
    unparsed: [],
  });
});

test("keeps the text of values it cannot read and reports them", () => {
  const { entry, unparsed } = read(SPELL, spell("8 AsP bzw. 16 AsP", "MU/KL/IN (modifiziert durch SK oder ZK)"));
  expect(entry?.values).toMatchObject({
    probe: ["MU", "KL", "IN"],
    probeModifikator: null,
    probeText: "MU/KL/IN (modifiziert durch SK oder ZK)",
    aspKostenText: "8 AsP bzw. 16 AsP",
    aspKosten: null,
  });
  expect(unparsed).toEqual([
    { field: "AsP-Kosten", value: "8 AsP bzw. 16 AsP" },
    { field: "Probe", value: "MU/KL/IN (modifiziert durch SK oder ZK)" },
  ]);
  const ritual = read(
    `${DEFAULT_BASE}ritual.html?ritual=Funkenflug`,
    spell("16 (Kosten sind nicht modifizierbar)", "MU/KL/IN (modifiziert durch SK)"),
  );
  expect(ritual.entry?.values).toMatchObject({
    art: "ritual",
    probeModifikator: "SK",
    aspKosten: 16,
    kostenModifizierbar: false,
  });
});

test("reads a ceremony", () => {
  const html = spell()
    .replace("AsP-Kosten:", "KaP-Kosten:")
    .replace("8 AsP", "16 KaP, davon 2 permanent")
    .replace("Zaubererweiterungen", "Liturgieerweiterungen");
  expect(read(`${DEFAULT_BASE}zeremonie.html?zeremonie=Funkenflug`, html).entry).toMatchObject({
    table: "liturgie",
    values: { art: "zeremonie", probe: ["MU", "KL", "IN"], kapKosten: 16, kapKostenPermanent: 2 },
    erweiterungen: [{ name: "Heller Funke" }],
  });
});

test("reads costs with a part per interval or a permanent part", () => {
  const costs = (text: string) => {
    const { aspKosten, aspKostenPro, aspKostenIntervall, aspKostenPermanent } = (read(SPELL, spell(text)).entry?.values ??
      {}) as Record<string, unknown>;
    return [aspKosten, aspKostenPro, aspKostenIntervall, aspKostenPermanent];
  };
  expect(costs("4 AsP (Aktivierung des Zaubers) + 2 AsP pro 5 Minuten")).toEqual([4, 2, "5 Minuten", null]);
  expect(costs("8 AsP + 1 AsP pro Meile (Kosten sind nicht modifizierbar)")).toEqual([8, 1, "Meile", null]);
  expect(costs("4 AsP pro Doppelgänger")).toEqual([0, 4, "Doppelgänger", null]);
  expect(costs("64 AsP, 16 davon permanent")).toEqual([64, null, null, 16]);
  expect(costs("32 Asp (davon 8 AsP permanent)")).toEqual([32, null, null, 8]);
});

test("reads talents, combat techniques and the publications of static pages", () => {
  const talent = grid("Schleichen", {
    "Probe:": "MU/IN/GE",
    Belastung: "nein, eventuell ja bei Glocken",
    "Steigerungsfaktor:": "A",
  });
  expect(read(`${DEFAULT_BASE}talent.html?talent=Schleichen`, talent).entry?.values).toMatchObject({
    probe: ["MU", "IN", "GE"],
    belastung: "evtl.",
    belastungText: "nein, eventuell ja bei Glocken",
    steigerungsfaktor: "A",
  });
  const technik = grid("Keulen", { "Leiteigenschaft:": "Gewandheit, Körperkraft", "Steigerungsfaktor:": "?" });
  expect(read(`${DEFAULT_BASE}kampftechnik.html?kampftechnik=Keulen`, technik)).toMatchObject({
    entry: { values: { leiteigenschaft: ["GE", "KK"], steigerungsfaktor: null } },
    unparsed: [{ field: "Steigerungsfaktor", value: "?" }],
  });
  expect(read(RULE, rule())).toEqual({
    entry: null,
    publikationen: [
      { buch: "Grundbuch", auflage: 2, seite: "250" },
      { buch: "Hammerbuch", auflage: null, seite: "7 f." },
    ],
    unparsed: [],
  });
  const other = (text: string) => read(RULE, page(["Regeln", "Hammerschlag"], `<p>Publikation: ${text}</p>`));
  expect(other("Regelwerk (3. überarb. Aufl.) Seite 216")).toMatchObject({
    publikationen: [{ buch: "Regelwerk", auflage: 3, seite: "216" }],
    unparsed: [],
  });
  expect(other("Funkenbuch, Seiten 12–14, 30")).toMatchObject({
    publikationen: [{ buch: "Funkenbuch", auflage: null, seite: "12–14, 30" }],
    unparsed: [],
  });
  expect(other("")).toMatchObject({ publikationen: [], unparsed: [{ field: "Publikation", value: "" }] });
  const withoutColon = page(["Professionen", "Köhler"], "<p><strong>Publikation(en)</strong><br>Funkenbuch, Seite 3</p>");
  expect(read(RULE, withoutColon).publikationen).toEqual([{ buch: "Funkenbuch", auflage: null, seite: "3" }]);
});

test("reads poisons, diseases and elixirs from the labelled paragraphs of static pages", () => {
  expect(read(POISON, poison())).toEqual({
    entry: {
      table: "gift",
      values: expect.objectContaining({
        kategorie: "Tierische Gifte",
        stufe: 3,
        art: "Waffengift, tierisch",
        widerstand: "Zähigkeit",
        wirkung: "1W6 SP / 1W3 SP\n\n- **Stufe 1–3:** Es kribbelt.",
        beginn: "sofort",
        dauer: null,
        kosten: "50 Silbertaler",
        beschreibung: "Das Gift ist kumulativ.",
        rezepttyp: [],
        brauschwierigkeit: null,
      }),
    },
    publikationen: [{ buch: "Käferbuch", auflage: null, seite: "12" }],
    unparsed: [],
  });
  expect(read(POISON, poison("QS")).entry?.values).toMatchObject({ stufe: null, stufeText: "QS" });
  expect(read(POISON, poison("viele")).unparsed).toEqual([{ field: "Stufe", value: "viele" }]);

  const disease = page(
    ["Gifte und Krankheiten", "Krankheiten", "Profane Krankheiten", "Funkenfieber"],
    `<p>Es glüht.</p><p><strong>Stufe:</strong> 2</p><p><strong>Ursachen:</strong> Funken</p><p><strong>Behandlung:</strong> Wasser</p>
    <p><strong>Inkubationszeit:</strong> 1 Tag</p><p><strong>Schaden:</strong></p>
    <p><strong>Gelungene Krankheitsprobe:</strong> 1 SP</p><p><strong>Misslungene Krankheitsprobe:</strong> keiner</p>
    <p><strong>Anmerkung:</strong> Auch Käfer erkranken.</p><p><strong>Besonderheiten:</strong> Man glüht nur einmal.</p>
    <p><strong>AP-Wert (Berufsgeheimnis):</strong> 8 AP (Voraussetzung: Alchimie 6)</p>`,
  );
  expect(read(`${DEFAULT_BASE}funkenfieber.html`, disease).entry).toMatchObject({
    table: "krankheit",
    values: {
      kategorie: "Profane Krankheiten",
      stufe: 2,
      ursachen: "Funken",
      behandlung: "Wasser",
      inkubationszeit: "1 Tag",
      schaden: "**Gelungene Krankheitsprobe:** 1 SP\n\n**Misslungene Krankheitsprobe:** keiner",
      dauer: null,
      anmerkung: "Auch Käfer erkranken.\n\n**Besonderheiten:** Man glüht nur einmal.",
      apWert: 8,
      apWertText: "8 AP (Voraussetzung: Alchimie 6)",
    },
  });

  const elixir = (stufen: string) =>
    page(
      ["Herbarium", "Rezepte", "Alchimistische Rezepte", "Elixiere", "Funkentrank"],
      `<p><strong>Rezepttyp:</strong> Nützlich, Heilung</p>
      <p><strong>Alternativer Name:</strong> Glutwasser</p><p>Er wärmt.</p>
      <p><strong>Kaufpreis:</strong> 5 Silbertaler</p>
      <p><strong>Typische Ingredenzien:</strong> Asche</p><p><strong>Labor:</strong> archaisch</p>
      <p><strong>Brauschwierigkeit:</strong> +/–0</p>
      <p><strong>AP-Wert </strong><a href="sf.html">(Berufsgeheimnis)</a><strong>: </strong>4 AP (Voraussetzung: Alchimie 6)</p>
      ${stufen}`,
    );
  const funken = ["eins", "zwei", "drei", "vier", "fünf", "sechs"];
  const read6 = (stufen: string) => read(`${DEFAULT_BASE}funkentrank.html`, elixir(stufen));
  expect(read6(`<p><strong>Qualitätsstufen</strong></p><ol>${funken.map((f) => `<li>${f}</li>`).join("")}</ol>`)).toEqual({
    entry: {
      table: "elixier",
      values: expect.objectContaining({
        rezepttyp: ["Nützlich", "Heilung"],
        alternativeNamen: "Glutwasser",
        beschreibung: "Er wärmt.",
        kosten: "5 Silbertaler",
        ingredienzien: "Asche",
        labor: "archaisch",
        brauschwierigkeit: 0,
        apWert: 4,
        apWertText: "4 AP (Voraussetzung: Alchimie 6)",
        qualitaetsstufen: funken,
      }),
    },
    publikationen: [],
    unparsed: [],
  });
  const labelled = funken.map((f, i) => `<p>${i + 1}: ${f}</p>`).join("");
  expect(read6(`<p><strong>Qualitätsstufen:</strong></p>${labelled}`).entry?.values).toMatchObject({
    qualitaetsstufen: funken,
  });
  expect(read6("<p><strong>Qualitätsstufen:</strong> je nach Laune</p>").unparsed).toContainEqual({
    field: "Qualitätsstufen",
    value: "je nach Laune",
  });
});

test("reads plants with their difficulties and uses per QS", () => {
  const plant = (anwendungen: string, suche: string, wissen: string) =>
    page(
      ["Herbarium", "Pflanzen", "Funkenkraut"],
      `<p><strong>Pflanzentyp:</strong> Heilpflanzen, Nutzpflanzen</p>
      <p><strong>Verbreitung:</strong> <em>Landschaftstyp:</em> Wald${suche} –2</p>
      <p><strong>Verbreitung der Pflanze:</strong></p><ul><li>Wälder: <strong>selten (2)</strong></li></ul>
      <p><strong>Bestimmungsschwierigkeit:</strong> –5 (nur im Dunkeln)</p>
      <p><strong>Anwendungen:</strong> ${anwendungen}</p>
      ${wissen}`,
    );
  const html = plant(
    "1/1/2/2/3/3",
    "</p><p><strong>Suchschwierigkeiten:</strong>",
    "<p><strong>Was weiß der Held über Funkenkraut?</strong></p><p>Es glimmt.</p>",
  );
  expect(read(`${DEFAULT_BASE}funkenkraut.html`, html).entry).toMatchObject({
    table: "pflanze",
    values: {
      pflanzentyp: ["Heilpflanzen", "Nutzpflanzen"],
      suchschwierigkeit: -2,
      bestimmungsschwierigkeit: -5,
      anwendungen: [1, 1, 2, 2, 3, 3],
      haeufigkeit: "- Wälder: **selten (2)**",
      wissen: "Es glimmt.",
    },
  });
  const other = plant("keine", "<br><em>Suchschwierigkeit:</em>", "<p><strong>QS 1:</strong> Es glüht.</p>");
  expect(read(`${DEFAULT_BASE}funkenkraut.html`, other)).toMatchObject({
    entry: { values: { suchschwierigkeit: -2, wissen: "**QS 1:** Es glüht." } },
    unparsed: [{ field: "Anwendungen", value: "keine" }],
  });
});

test("reads special abilities and advantages with their AP value", () => {
  const ability = page(
    ["Sonderfertigkeiten", "Magische Sonderfertigkeiten", "Kampfsonderfertigkeiten", "Funkenhieb"],
    `<h1>Funkenhieb</h1><p>(Spezialmanöver)</p><p><strong>Regel:</strong> Der Hieb sprüht.</p>
    <p><strong>Voraussetzungen:</strong> MU 13</p>
    <p><strong>Kampftechniken:</strong> Hiebwaffen, Schwerter</p>
    <p><strong>Erweiterte Zaubersonderfertigkeiten:</strong> Funkenflug,<br>Glut</p>
    <p><strong>AP-Wert:</strong> 15 Abenteuerpunkte</p><p>*) Auch bei Regen.</p>`,
  );
  expect(read(`${DEFAULT_BASE}funkenhieb.html`, ability).entry).toMatchObject({
    table: "sonderfertigkeit",
    values: {
      art: "magisch",
      kategorie: "Kampfsonderfertigkeiten",
      typ: "Spezialmanöver",
      erweiterteSonderfertigkeiten: ["Funkenflug", "Glut"],
      regel: "Der Hieb sprüht.",
      voraussetzungen: "MU 13",
      kampftechniken: ["Hiebwaffen", "Schwerter"],
      apWert: 15,
      apWertText: "15 Abenteuerpunkte",
      anmerkung: "\\*) Auch bei Regen.",
    },
  });
  const advantage = (groups: string[], ap: string) =>
    page(
      ["Vor- und Nachteile", ...groups, "Funkenblick"],
      `<p><strong>Regel:</strong> Funken.</p><p><strong>AP-Wert:</strong> ${ap}</p>`,
    );
  expect(read(`${DEFAULT_BASE}funkenblick.html`, advantage(["Vorteil"], "5 Abenteuerpunkte")).entry).toMatchObject({
    table: "vorteil",
    values: { art: "vorteil", tier: false, apWert: 5 },
  });
  expect(
    read(`${DEFAULT_BASE}funkenblick.html`, advantage(["Tiervor- und -nachteile", "Nachteile (Tiere)"], "–10")).entry,
  ).toMatchObject({
    table: "vorteil",
    values: { art: "nachteil", tier: true, apWert: -10, apWertText: "–10" },
  });
});

test("reads labels however the wiki marks them", () => {
  const html = page(
    ["Sonderfertigkeiten", "Karmale Sonderfertigkeiten", "Funkensprung"],
    `<p>(Manöver)<strong><br><br>Regel:</strong> Es funkt:</p><p><strong>#</strong> hell</p>
    <p><strong>Erschwernis: -</strong>2</p>
    <div><strong><br>Voraussetzungen:</strong>: keine</div>
    <p><span><span><strong>AsP-Kosten:</strong></span></span> <span>4 AsP</span></p>
    <p>K<strong>ampftechniken:</strong> alle</p>
    <p>Merkmal: Feuer</p>
    <p>➤ Links: Funken</p>`,
  );
  expect(read(`${DEFAULT_BASE}funkensprung.html`, html).entry).toMatchObject({
    table: "sonderfertigkeit",
    values: {
      art: "karmal",
      regel: "Es funkt:\n\n- hell",
      erschwernis: "-2",
      voraussetzungen: "keine",
      aspKostenText: "4 AsP",
      kampftechniken: ["alle"],
      merkmal: ["Feuer"],
      apWert: null,
    },
  });
});

test("reads a rule printed below the title, and no number when there are several", () => {
  const html = page(
    ["Sonderfertigkeiten", "Profane Sonderfertigkeiten", "Funkensprung"],
    `<p><strong>Funkensprung</strong></p><p>Das Tier springt.</p><p><strong>Boni:</strong> GE +1</p>
    <p><strong>AP-Wert:</strong> Stufe I/II: 10/15 Abenteuerpunkte</p>
    <p><strong>Volumen:</strong> 3/6 Punkte</p>`,
  );
  expect(read(`${DEFAULT_BASE}funkensprung.html`, html)).toMatchObject({
    entry: {
      values: { regel: "Das Tier springt.\n\n**Boni:** GE +1", apWert: null, volumen: null, volumenText: "3/6 Punkte" },
    },
    unparsed: [{ field: "Volumen", value: "3/6 Punkte" }],
  });
});

test("reads abilities without the usual labels, but not the pages that compare them", () => {
  const profile = `<p><strong>15 AP</strong> · Fest · Funkenwesen</p><p><strong>Wirkung:</strong> Es glüht.</p>`;
  const ability = (content: string) =>
    read(
      `${DEFAULT_BASE}gluehen.html`,
      page(["Sonderfertigkeiten", "Tierische Sonderfertigkeiten", "Glühen"], `<h2>Glühen</h2>${content}`),
    ).entry;
  expect(ability(profile)).toMatchObject({ values: { regel: "Es glüht.", apWert: 15, apWertText: "15 AP" } });
  expect(ability("<p><strong>AP-Wert:</strong> <strong>20 AP</strong></p>")).toMatchObject({
    values: { apWert: 20, apWertText: "20 AP" },
  });
  expect(ability("<p><strong>Wirkung:</strong> Es glüht.</p><p><strong>AsP-Kosten:</strong> 4 AsP</p>")).toMatchObject({
    values: { regel: "Es glüht.", aspKostenText: "4 AsP", apWert: null },
  });
  expect(ability(profile + profile)).toBeNull();
});

test("reads the stats of weapons and armour from their tables", () => {
  const table = (rows: string[][]) =>
    `<table>${rows.map((row, i) => `<tr>${row.map((cell) => (i === 0 ? `<th>${cell}</th>` : `<td>${cell}</td>`)).join("")}</tr>`).join("")}</table>`;
  const weapon = (mods: string[], ...rows: string[][]) =>
    page(
      ["Rüstkammer", "Waffen", "Hiebwaffen", "Reguläre Hiebwaffen", "Funkenstab"],
      `${table([
        ["Name", "TP", "L+S", ...mods, "RW", "Gewicht", "Preis"].map((label) => `<strong>${label}</strong>`),
        ...rows,
      ])}<p><strong>Waffenvorteil:</strong> Er sprüht.</p><p><strong>Waffennachteil:</strong> Er raucht.</p>`,
    );
  const separate = weapon(
    ["AT-Mod", "PA-Mod"],
    ["Funkenstab", "1W6+2", "GE/KK 15", "–1", "+2", "mittel", "2 Stein", "9 Silbertaler"],
    ["Funkenstab mit Kugel", "1W6+3", "KK 13", "–1", "+1", "mittel", "3 Stein", "9 Silbertaler"],
  );
  const together = weapon(["AT/PA-Mod"], ["Funkenstab", "1W6+2", "GE/KK 15", "–1/+2", "mittel", "2 Stein", "9 Silbertaler"]);
  for (const html of [separate, together])
    expect(read(`${DEFAULT_BASE}funkenstab.html`, html).entry).toMatchObject({
      table: "waffe",
      values: {
        kampftechnik: "Hiebwaffen",
        tp: "1W6+2",
        leiteigenschaft: ["GE", "KK"],
        schadensschwelle: 15,
        attackeMod: -1,
        paradeMod: 2,
        reichweite: "mittel",
        gewicht: "2 Stein",
        preis: "9 Silbertaler",
        vorteil: "Er sprüht.",
        nachteil: "Er raucht.",
      },
    });

  const category = page(
    ["Rüstkammer", "Waffen", "Funkenstäbe"],
    "<p>Funkenstab<br>TP: 1W6<br>RW: kurz<br>Preis: je nach Waffe</p>",
  );
  expect(read(`${DEFAULT_BASE}funkenstaebe.html`, category).entry).toBeNull();

  const armour = page(
    ["Rüstkammer", "Rüstung", "Funkenrüstung", "Funkenpanzer"],
    `${table([
      ["Rüstungsschutz", "Belastungsstufe", "zusätzliche Abzüge"],
      ["4", "2", "–1 GS"],
    ])}<p><strong>Rüstungsvorteil:</strong> warm</p>`,
  );
  expect(read(`${DEFAULT_BASE}funkenpanzer.html`, armour).entry).toMatchObject({
    table: "ruestung",
    values: { kategorie: "Funkenrüstung", rs: 4, be: 2, abzuege: "–1 GS", vorteil: "warm" },
  });
});

test("leaves out the attacks of a creature's variants", () => {
  const variant = "<p><strong>Erfahren:</strong></p><p><strong>Biss:</strong> <strong>AT</strong> 15</p>";
  const names = (html: string) => {
    const { entry } = read(CREATURE, html);
    return entry?.table === "kreatur" ? entry.angriffe.map(({ name, at, fk }) => [name, at ?? fk]) : null;
  };
  expect(names(creature().replace("<p><strong>Publikation", `${variant}<p><strong>Publikation`))).toEqual(names(creature()));
});

test("reads creatures and attacks however the wiki marks them", () => {
  const html = page(
    ["Bestiarium", "Untote", "Funkenskelett"],
    `<p>Gewicht: 9 Stein</p><p><strong>Geistige Eigenschaften</strong> wie Funken</p>
    <p>MU 20 KL8 KK 14+LA<br><strong>LeP 11</strong> <strong>AsP</strong> - <strong>KaP</strong> -<br><strong>INI 9</strong>+1W6</p>
    <p><strong>Biss</strong> <strong>AT</strong> 12 <strong>TP</strong> 1W6 SP <strong>Hieb:[ AT</strong> 10 <strong>TP</strong> 1W6+2</p>
    <p><strong>Zerre</strong>n<strong>: AT</strong> 8 TP 1W3 <strong>RW</strong> kurz oder Waffe, AT, TP: je nach Waffe</p>
    <p><strong>Stab, lang</strong> <strong>(2H):</strong> <strong>AT</strong> 9 <strong>PA</strong> 5<br><strong>TP</strong> 1W6+4(+Glut bei SP)*<strong>RW</strong> lang</p>
    <p><strong>Maul</strong> und <strong>Klauen:</strong> <strong>AT</strong> 7 <strong>TP</strong> 1W6</p>
    <p><strong>VW</strong> 5 <strong>RS</strong> 2 <strong>Aktionen</strong>:1</p>
    <p><strong>Anmerkung:</strong> immun gegen Feuer</p><p><strong>Erfahren:</strong> LeP 15 statt 11</p>
    <p><strong>Nachteile:</strong> Lichtempfindlich</p>
    <p><strong>Talente</strong> Klettern 4 Anzahl: 1</p>
    <p><strong>Schmerz +1 bei:</strong> 5 LeP</p>
    <p><strong>Sonderregel:</strong></p><p><strong>Glut:</strong> Es glüht.</p><p><strong>Asche:</strong> Es zerfällt.</p>
    <p><strong>Stufe 3</strong><br><strong>Wirkung:</strong> 1 SP<br><em>Kosten: 5 S</em></p><p><strong>Anmerkung:</strong> Es brennt.<br><em>Ruß:</em> Es färbt ab.</p>
    <p>Publikationen: Funkenbuch S. 5</p>`,
  );
  expect(read(CREATURE, html).entry).toMatchObject({
    table: "kreatur",
    values: {
      gewicht: "9 Stein",
      werte: expect.stringContaining("**Geistige Eigenschaften** wie Funken"),
      mu: 20,
      lep: 11,
      ini: 9,
      kl: 8,
      kk: null,
      vw: 5,
      rs: 2,
      be: null,
      aktionen: 1,
      vorteileNachteile: "**Nachteile:** Lichtempfindlich",
      talente: "Klettern 4",
      anzahl: "1",
      schmerz: "5 LeP",
      anmerkung: "immun gegen Feuer\n\n**Erfahren:** LeP 15 statt 11",
      sonderregeln:
        "**Glut:** Es glüht.\n\n**Asche:** Es zerfällt.\n\n**Stufe 3**\n**Wirkung:** 1 SP\n_Kosten: 5 S_\n\n**Anmerkung:** Es brennt.\n_Ruß:_ Es färbt ab.",
    },
    angriffe: [
      { name: "Biss", at: 12, tp: "1W6 SP" },
      { name: "Hieb", at: 10, tp: "1W6+2" },
      { name: "Zerren", at: 8, tp: "1W3" },
      { name: "Stab, lang (2H)", at: 9, pa: 5, tp: "1W6+4(+Glut bei SP)\\*", rw: "lang" },
      { name: "Maul und Klauen", at: 7, tp: "1W6" },
    ],
  });
});

test("reads the stat block of creatures", () => {
  expect(read(CREATURE, creature())).toEqual({
    entry: {
      table: "kreatur",
      values: expect.objectContaining({
        kategorie: "Tiere",
        gewicht: "40 Stein",
        werte: expect.stringMatching(
          /^\*\*MU\*\* 14 .*\n.*\n\*\*LeP\\\*\*\* 30 \(60\) .*\n\*\*AW\*\* 7 .* \*\*GS\*\* 1\.200\/6 .*\n\*\*RS\/BE 1\/0\*\*\n\*\*Aktionen:\*\* 1$/,
        ),
        mu: 14,
        kl: 10,
        in: 13,
        ch: 12,
        ff: 11,
        ge: 14,
        ko: 13,
        kk: 12,
        lep: 30,
        asp: null,
        kap: null,
        ini: 14,
        vw: 7,
        sk: -1,
        zk: 0,
        gs: 1200,
        gsText: "1.200/6 (in der Luft / an Land)",
        zauberLiturgien: "**Zauber:** Funkenflug 12\n\n**Liturgien:** Glutsegen 4",
        rs: 1,
        be: 0,
        aktionen: 1,
        vorteileNachteile: "Glutsinn\n\n**Zusätzliche Vorteile:** kann glühen",
        sonderfertigkeiten: "Funkenhieb",
        typus: "Tier, nicht humanoid",
        kampfverhalten: "glüht",
        flucht: "bei Regen",
        sonderregeln: "Funkenflug: Der Wolf sprüht Funken.",
      }),
      angriffe: [
        { name: "Biss", at: 13, pa: null, fk: null, lz: null, tp: "1W6+3", rw: "kurz", text: "Biss: AT 13 TP 1W6+3 RW kurz" },
        {
          name: "Waffenlos",
          at: 10,
          pa: 5,
          fk: null,
          lz: null,
          tp: "1W6",
          rw: "kurz",
          text: "Waffenlos: AT 10 PA 5 TP 1W6 RW kurz",
        },
        {
          name: "Funkenhauch",
          at: null,
          pa: null,
          fk: 12,
          lz: 1,
          tp: "2W6 SP",
          rw: "5/10/15",
          text: "Funkenhauch: FK 12, LZ 1 SP 2W6 RW 5/10/15",
        },
      ],
      kunde: [
        { talent: "Tierkunde (Ungeheuer)", qs: 1, text: "Er glüht." },
        { talent: "Tierkunde (Ungeheuer)", qs: 2, text: "Er glüht im\nDunkeln." },
        { talent: "Tierkunde (Ungeheuer)", qs: 3, text: "Er glüht nie." },
      ],
    },
    publikationen: [{ buch: "Wolfsbuch", auflage: null, seite: "7" }],
    unparsed: [],
  });
  expect(read(CREATURE, creature("wie Geweihte"))).toMatchObject({ entry: { values: { lep: null } }, unparsed: [] });
  expect(read(CREATURE, creature("1W6+30")).unparsed).toEqual([{ field: "LeP", value: "1W6+30" }]);
});

test("types no overview or other page of a category", () => {
  const paths = [
    ["Bestiarium", "Tiere"],
    ["Sonderfertigkeiten", "Profane Sonderfertigkeiten", "Übersicht"],
    ["Vor- und Nachteile", "Nachteile"],
    ["Gifte und Krankheiten", "Gifte", "Tierische Gifte"],
    ["Herbarium", "Rezepte", "Funkenöl"],
  ];
  for (const path of paths) expect(read(RULE, page(path, "<p><strong>Wirkung:</strong> Funken</p>")).entry).toBeNull();
  const poisonPath = ["Gifte und Krankheiten", "Gifte", "Tierische Gifte", "Funkengift"];
  expect(read(POISON, page(poisonPath, "<p>In Arbeit</p>")).entry).toBeNull();
});

test("reads botch and critical tables with the detail tables of their results", () => {
  expect(read(BOTCH, botch())).toEqual({
    entry: {
      table: "wurftabelle",
      values: { art: "patzer" },
      ergebnisse: [
        { kategorie: null, von: 2, bis: 2, name: "Funken verloren", text: "Die Funken erlöschen. Sie glimmen nicht mehr." },
        { kategorie: null, von: 3, bis: 3, name: "Funkenregen", text: "Es regnet Funken." },
        { kategorie: null, von: 4, bis: 4, name: null, text: "Nichts passiert." },
        { kategorie: "Funken verloren", von: 1, bis: 10, name: null, text: "Die Funken sind weg." },
        { kategorie: "Funken verloren", von: 11, bis: 20, name: null, text: "Die Funken glimmen noch." },
        { kategorie: "Funkenregen", von: 1, bis: 20, name: null, text: "nochmal würfeln" },
      ],
    },
    publikationen: [{ buch: "Funkenbuch", auflage: null, seite: "3" }],
    unparsed: [],
  });
  const critical = botch(["Regeln", "Optionale Regeln", "Kritische Erfolge", "Funkentreffer"]);
  expect(read(BOTCH, critical).entry?.values).toEqual({ art: "kritisch" });
});
