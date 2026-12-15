import type { WikiHit } from "@dsabot/db";
import { charLength } from "@dsabot/rules";
import type { Handler } from "../types.ts";

const WIKI = /^wiki (?<search>[^\n]*)(?=\n?$)/iu;
const MAX_MESSAGE = 2000;

export const wiki: Handler = async ({ author, content, context }) => {
  const match = WIKI.exec(content);
  if (!match) return null;
  const search = context.wiki;
  if (!search) return [`${author.mention} Die Wiki-Suche ist nicht eingerichtet.`];
  const term = match.groups?.search ?? "";
  let hits: WikiHit[];
  let bodyHits: WikiHit[];
  try {
    hits = await search.find(term, false);
    bodyHits = (hits[0]?.score ?? 0) < 60 ? await search.find(term, true) : [];
  } catch {
    return [`${author.mention} Die Wiki-Suche ist gerade nicht erreichbar.`];
  }
  return wikiAnswer(author.mention, hits, bodyHits);
};

function sameHit(a: WikiHit, b: WikiHit): boolean {
  return a.title === b.title && a.url === b.url && a.body === b.body && a.score === b.score;
}

export function wikiAnswer(mention: string, hits: WikiHit[], bodyHits: WikiHit[]): string[] {
  const top = hits[0]?.score ?? 0;
  let matches = hits
    .filter((hit) => hit.score + 20 > top)
    .sort((a, b) => charLength(a.title) - charLength(b.title))
    .sort((a, b) => b.score - a.score);
  if (bodyHits.length > 0) {
    const weight = (hit: WikiHit) => hit.score * (bodyHits.some((bodyHit) => sameHit(bodyHit, hit)) ? 6 : 1);
    matches = [...matches, ...bodyHits].sort((a, b) => weight(b) - weight(a)).slice(0, 5);
  }
  const messages = [[mention, ...matches.map((hit) => `${hit.title} (${hit.score}%): <${hit.url}>`)].join("\n")];
  const first = matches[0];
  if (first && first.score > 80 && first.body) {
    let next = `**${first.title}**`;
    for (const section of first.body.split("\n\n")) {
      const joined = `${next}\n${section}`;
      if (charLength(joined) <= MAX_MESSAGE) {
        next = joined;
      } else {
        messages.push(...pieces(next));
        next = section;
      }
    }
    messages.push(...pieces(next));
  }
  return messages;
}

function pieces(text: string): string[] {
  const chars = [...text];
  return Array.from({ length: Math.ceil(chars.length / MAX_MESSAGE) }, (_, i) =>
    chars.slice(i * MAX_MESSAGE, (i + 1) * MAX_MESSAGE).join(""),
  );
}
