import type { WikiHit } from "@dsabot/db";
import { charLength } from "@dsabot/rules";
import { MAX_MESSAGE } from "../messages.ts";
import type { Answer, Request } from "../types.ts";

// The title search gets slower with the length of the term.
const MAX_TERM = 100;

export async function wiki(term: string, { author, context }: Request): Promise<Answer> {
  const search = context.wiki;
  if (!search) return { send: [`${author.mention} Die Wiki-Suche ist nicht eingerichtet.`] };
  const searched = term.slice(0, MAX_TERM);
  let hits: WikiHit[];
  let bodyHits: WikiHit[];
  try {
    hits = await search.find(searched, false);
    bodyHits = (hits[0]?.score ?? 0) < 60 ? await search.find(searched, true) : [];
  } catch {
    return { send: [`${author.mention} Die Wiki-Suche ist gerade nicht erreichbar.`] };
  }
  return { send: wikiAnswer(author.mention, hits, bodyHits) };
}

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
        messages.push(next);
        next = section;
      }
    }
    messages.push(next);
  }
  return messages;
}
