export interface Step {
  send: string;
  expect: string[];
}

export interface Case {
  name: string;
  steps: Step[];
}

// Backticks are not special in a regular expression, and escaping them is an error with the u flag.
const FENCE = "```";
const N = String.raw`-?\d+`;
const RESULT = String.raw`(Bestanden|Nicht bestanden|Kritischer Erfolg!|Unbestätigter|Patzer!|Probe nicht möglich)[^\n]*`;
const check = (comment: string, lines: string) => String.raw`{m} ${comment}\n${FENCE}py\n${lines}\n${FENCE}`;
const attribute = (comment: string) => check(comment, String.raw`EEW:[ \d-]+\n([\s\S]*\n)?${RESULT}`);
const skill = (comment: string) =>
  check(comment, String.raw`(Routineprobe: ${N} FP = QS \d|EEW:[ \d-]+\n([\s\S]*\n)?${RESULT})`);
const refusable = (comment: string, what: string) => `(${skill(comment)}|{m} Einsatz von ${what} nicht erlaubt)`;
const roll = (comment: string, dice: string) => String.raw`{m} ${comment}\n${dice}\nErgebnis: \*\*${N}\*\*`;
const cumulative = (comment: string) => check(comment, String.raw`(Runde +\d+: .+\n)+\n.+`);

export const CASES: Case[] = [
  {
    name: "silent in a channel that was not summoned",
    steps: [{ send: "d20", expect: [] }],
  },
  {
    name: "SUMMON adds the channel",
    steps: [
      { send: "SUMMON", expect: [] },
      { send: "{bot} SUMMON", expect: ["I'm listening for rolls here!"] },
      { send: "{bot} SUMMON", expect: ["I am already listening"] },
    ],
  },
  {
    name: "help",
    steps: [{ send: "help", expect: [String.raw`{m} Würfelhelfer: https://fidge123\.github\.io/DSAbot/`] }],
  },
  {
    name: "dice rolls",
    steps: [
      { send: "1d6", expect: [roll("", String.raw`1d6: \[\d\]`)] },
      { send: "3W20 +1", expect: [roll("", String.raw`3d20: \[\d+ \+ \d+ \+ \d+\]`)] },
      { send: "3d6+3 Axt", expect: [roll("Axt", String.raw`3d6: \[\d \+ \d \+ \d\]`)] },
      { send: "d20 - d6", expect: [roll("", String.raw`1d20: \[\d+\] 1d6: \[\d\]`)] },
      { send: "(1+2)*3", expect: ["{m} \n\nErgebnis: \\*\\*9\\*\\*"] },
    ],
  },
  {
    name: "attribute checks",
    steps: [
      { send: "12,12 - 1", expect: [attribute("")] },
      { send: "17-4 Wuchtschlag II", expect: [attribute("Wuchtschlag II")] },
      { send: "8 -3 -2 -4 Angst", expect: [String.raw`{m} Angst\n${FENCE}py\nEEW:  -1\nProbe nicht möglich\n${FENCE}`] },
    ],
  },
  {
    name: "skill check and its follow-ups",
    steps: [
      { send: "14 14 15 @ 10-1-2 Kraftakt", expect: [skill("Kraftakt")] },
      { send: "retry", expect: [skill("Kraftakt")] },
      { send: "repeat", expect: [skill("Kraftakt")] },
      { send: "force", expect: [skill("Kraftakt")] },
      { send: "schips rkr", expect: [refusable("Kraftakt", "Schips")] },
      { send: "begabung 1", expect: [refusable("Kraftakt", "Begabung")] },
      { send: "unfähig", expect: [skill("Kraftakt")] },
    ],
  },
  {
    name: "skill checks",
    steps: [
      { send: "12,12,14 @ 4 - 1", expect: [skill("")] },
      { send: "f 13,14,15 @ 12", expect: [skill("")] },
      { send: "4 5 15 @ 12 -4", expect: [String.raw`{m} \n${FENCE}py\nEEW:   0   1  11\nProbe nicht möglich\n${FENCE}`] },
    ],
  },
  {
    name: "cumulative checks",
    steps: [
      { send: "Sammelprobe 3 * 30 Min 12 13 14 @ 5", expect: [cumulative("")] },
      { send: "S5x5KR 12,12,12@2 Wildnisleben", expect: [cumulative("Wildnisleben")] },
    ],
  },
  {
    name: "hit zones",
    steps: [
      { send: "hz mensch klein", expect: [String.raw`{m} - Ergebnis: \d+\nHumanoid \(klein\): .+ getroffen(\n.+)?`] },
      {
        send: "trefferzone wesen riesig",
        expect: [String.raw`{m} - Ergebnis: \d+\nNon-Humanoid \(riesig\): .+ getroffen(\n.+)?`],
      },
    ],
  },
  {
    name: "notes, after the Schips above",
    steps: [
      {
        send: "notes",
        expect: [String.raw`({m}\n${FENCE}schips_[^\n]+? +\d+ +-- [^\n]+${FENCE}|{m} Es gibt keine Notizen\.)`],
      },
      { send: "note:e2e_lep->30", expect: ["{m} e2e_lep ist jetzt 30\\."] },
      { send: "notes", expect: [String.raw`{m}\n${FENCE}[\s\S]*e2e_lep +30 +-- [\s\S]+${FENCE}`] },
      { send: "delete note e2e_lep", expect: ["{m} e2e_lep war 30 und wurde nun gelöscht\\."] },
      { send: "delete note e2e_lep", expect: ["{m} Es gibt keine Notiz e2e_lep\\."] },
    ],
  },
  {
    name: "statistics after the rolls above",
    steps: [{ send: "stats", expect: [String.raw`{m}[\s\S]+`] }],
  },
  {
    name: "wiki answers, with or without a wiki in the database",
    steps: [{ send: "wiki Wuchtschlag", expect: [String.raw`{m}[\s\S]*`] }],
  },
  {
    name: "BEGONE removes the channel",
    steps: [
      { send: "{bot} BEGONE", expect: ["I have left"] },
      { send: "d20", expect: [] },
    ],
  },
];

export function pattern(expected: string, mention: string): RegExp {
  return new RegExp(`^${expected.replaceAll("{m}", mention)}$`, "u");
}
