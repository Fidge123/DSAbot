// Hit zones, ported from bot/hit_zone.py.

const SIZES: Record<string, string> = {
  small: "s",
  medium: "m",
  large: "l",
  huge: "xl",
  klein: "s",
  mittel: "m",
  groß: "l",
  riesig: "xl",
  s: "s",
  m: "m",
  l: "l",
  xl: "xl",
};

const CATEGORIES: Record<string, string> = {
  humanoid: "h",
  human: "h",
  mensch: "h",
  "non-humanoid": "n",
  "non-human": "n",
  wesen: "n",
  kreatur: "n",
};

const KEYWORDS = ["hz", "hitzone", "tz", "trefferzone"];

/** Size and category of a hit zone request, or null; the keyword is case-sensitive, size and category are not. */
export function parseHitZone(message: string): { size: string; category: string } | null {
  const words = message.split(" ");
  const hasKeyword = words.some((word) => KEYWORDS.includes(word));
  const size = words.map((word) => SIZES[word.toLowerCase()]).find((value) => value !== undefined);
  const category = words.map((word) => CATEGORIES[word.toLowerCase()]).find((value) => value !== undefined);
  return hasKeyword && size && category ? { size, category } : null;
}

function humanoid(die: number, limits: [number, number, number]): string {
  if (die <= limits[0]) return "Kopf";
  if (die <= limits[1]) return "Torso";
  if (die <= limits[2]) return die % 2 === 0 ? "rechter Arm" : "linker Arm";
  return die % 2 === 0 ? "rechtes Bein" : "linkes Bein";
}

function nonHumanoid4(die: number, limits: [number, number, number]): string {
  if (die <= limits[0]) return "Kopf";
  if (die <= limits[1]) return "Torso";
  if (die <= limits[2]) return "vordere Beine";
  return "hintere Beine";
}

function nonHumanoid6(die: number, limits: [number, number, number, number, number]): string {
  if (die <= limits[0]) return "Kopf";
  if (die <= limits[1]) return "Torso";
  if (die <= limits[2]) return "vordere Gliedmaßen";
  if (die <= limits[3]) return "mittlere Gliedmaßen (z.B. Flügel)";
  if (die <= limits[4]) return "hintere Gliedmaßen";
  return "Schwanz";
}

function hitZoneEffect(zone: string): string {
  if (zone === "Kopf") return "Wundeffekt ab KO/2 Schadenspunkte: Eine Stufe Betäubung";
  if (zone === "Torso") return "Wundeffekt ab KO/2 Schadenspunkte: Zusätzlich 1W3+1 SP";
  if (zone.includes("Arm")) return "Wundeffekt ab KO/2 Schadenspunkte: Lässt Objekt fallen, außer Schilder und 2H-Waffen";
  return "Wundeffekt ab KO/2 Schadenspunkte: Geht zu Boden und erleidet Status _Liegend_";
}

/** The lines describing the zone hit by a d20 roll of `die`. */
export function hitZoneLines(size: string, category: string, die: number): string[] {
  const lines: string[] = [];
  const human = (label: string, limits: [number, number, number]) => {
    const hit = humanoid(die, limits);
    lines.push(`Humanoid (${label}): ${hit} getroffen`, hitZoneEffect(hit));
  };
  if (category === "h") {
    if (size === "s") human("klein", [6, 10, 18]);
    if (size === "m") human("mittel", [2, 12, 16]);
    if (size === "l") human("groß", [2, 6, 16]);
  }
  if (category === "n") {
    if (size === "s") lines.push(`Non-Humanoid (klein): ${nonHumanoid4(die, [4, 12, 16])} getroffen`);
    if (size === "m") lines.push(`Non-Humanoid (mittel): ${nonHumanoid4(die, [4, 10, 16])} getroffen`);
    if (size === "l") {
      lines.push(`Non-Humanoid, vierbeinig (groß): ${nonHumanoid4(die, [5, 11, 16])} getroffen`);
      lines.push(`Non-Humanoid, sechs Gliedmaßen (groß): ${nonHumanoid6(die, [4, 12, 14, 16, 18])} getroffen`);
    }
    if (size === "xl") lines.push(`Non-Humanoid (riesig): ${nonHumanoid6(die, [2, 10, 14, 16, 18])} getroffen`);
  }
  return lines;
}
