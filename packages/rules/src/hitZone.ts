type Size = "s" | "m" | "l" | "xl";
type Category = "humanoid" | "nonHumanoid";

/** Looks up a value by any of its words. */
function byWord<T extends string>(groups: Record<T, string[]>): Map<string, T> {
  return new Map(Object.entries<string[]>(groups).flatMap(([value, words]) => words.map((word) => [word, value as T])));
}

const SIZES = byWord<Size>({
  s: ["s", "small", "klein"],
  m: ["m", "medium", "mittel"],
  l: ["l", "large", "groß"],
  xl: ["xl", "huge", "riesig"],
});
const CATEGORIES = byWord<Category>({
  humanoid: ["humanoid", "human", "mensch"],
  nonHumanoid: ["non-humanoid", "non-human", "wesen", "kreatur"],
});

const KEYWORDS = ["hz", "hitzone", "tz", "trefferzone"];

export function parseHitZone(message: string): { size: Size; category: Category } | null {
  const words = message.split(" ");
  const size = words.map((word) => SIZES.get(word.toLowerCase())).find((value) => value !== undefined);
  const category = words.map((word) => CATEGORIES.get(word.toLowerCase())).find((value) => value !== undefined);
  return words.some((word) => KEYWORDS.includes(word)) && size && category ? { size, category } : null;
}

const HUMANOID = ["Kopf", "Torso", "Arm", "Bein"];
const FOUR_LEGS = ["Kopf", "Torso", "vordere Beine", "hintere Beine"];
const SIX_LIMBS = [
  "Kopf",
  "Torso",
  "vordere Gliedmaßen",
  "mittlere Gliedmaßen (z.B. Flügel)",
  "hintere Gliedmaßen",
  "Schwanz",
];

/** A die up to the first limit hits the first zone, up to the second limit the second zone, and so on. */
interface Body {
  label: string;
  zones: string[];
  limits: number[];
}

const BODIES: Record<Category, Partial<Record<Size, Body[]>>> = {
  humanoid: {
    s: [{ label: "Humanoid (klein)", zones: HUMANOID, limits: [6, 10, 18] }],
    m: [{ label: "Humanoid (mittel)", zones: HUMANOID, limits: [2, 12, 16] }],
    l: [{ label: "Humanoid (groß)", zones: HUMANOID, limits: [2, 6, 16] }],
  },
  nonHumanoid: {
    s: [{ label: "Non-Humanoid (klein)", zones: FOUR_LEGS, limits: [4, 12, 16] }],
    m: [{ label: "Non-Humanoid (mittel)", zones: FOUR_LEGS, limits: [4, 10, 16] }],
    l: [
      { label: "Non-Humanoid, vierbeinig (groß)", zones: FOUR_LEGS, limits: [5, 11, 16] },
      { label: "Non-Humanoid, sechs Gliedmaßen (groß)", zones: SIX_LIMBS, limits: [4, 12, 14, 16, 18] },
    ],
    xl: [{ label: "Non-Humanoid (riesig)", zones: SIX_LIMBS, limits: [2, 10, 14, 16, 18] }],
  },
};

const WOUND_EFFECTS: Record<string, string> = {
  Kopf: "Eine Stufe Betäubung",
  Torso: "Zusätzlich 1W3+1 SP",
  Arm: "Lässt Objekt fallen, außer Schilder und 2H-Waffen",
  Bein: "Geht zu Boden und erleidet Status _Liegend_",
};

/** An even die hits the right arm or leg of a humanoid, an odd die the left one. */
function side(zone: string, die: number): string {
  const right = die % 2 === 0;
  if (zone === "Arm") return right ? "rechter Arm" : "linker Arm";
  if (zone === "Bein") return right ? "rechtes Bein" : "linkes Bein";
  return zone;
}

export function hitZoneLines(size: Size, category: Category, die: number): string[] {
  return (BODIES[category][size] ?? []).flatMap(({ label, zones, limits }) => {
    const zone = zones[limits.filter((limit) => die > limit).length] ?? "";
    if (category === "nonHumanoid") return [`${label}: ${zone} getroffen`];
    return [`${label}: ${side(zone, die)} getroffen`, `Wundeffekt ab KO/2 Schadenspunkte: ${WOUND_EFFECTS[zone]}`];
  });
}
