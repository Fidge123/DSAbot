import type { WikiHit } from "@dsabot/db";
import { charLength } from "../messages.ts";
import type { Answer, Request } from "../types.ts";

// The title search gets slower with the length of the term.
const MAX_TERM = 100;

export async function wiki(term: string, { author, context }: Request): Promise<Answer> {
  const searched = term.slice(0, MAX_TERM);
  let hits: WikiHit[];
  let bodyHits: WikiHit[];
  try {
    hits = await context.wiki.find(searched, false);
    bodyHits = (hits[0]?.score ?? 0) < 60 ? await context.wiki.find(searched, true) : [];
  } catch (error) {
    console.error("Could not search the wiki:", error);
    return { send: [`${author.mention} Die Wiki-Suche ist gerade nicht erreichbar.`] };
  }
  return { send: wikiAnswer(author.mention, hits, bodyHits) };
}

export function wikiAnswer(mention: string, hits: WikiHit[], bodyHits: WikiHit[]): string[] {
  const top = hits[0]?.score ?? 0;
  let matches = hits
    .filter((hit) => hit.score + 20 > top)
    .sort((a, b) => b.score - a.score || charLength(a.title) - charLength(b.title));
  if (bodyHits.length > 0) {
    const weight = (hit: WikiHit) => hit.score * (bodyHits.includes(hit) ? 6 : 1);
    matches = [...matches, ...bodyHits]
      .sort((a, b) => weight(b) - weight(a))
      .filter(({ url }, i, sorted) => sorted.findIndex((hit) => hit.url === url) === i)
      .slice(0, 5);
  }
  const messages = [[mention, ...matches.map((hit) => `${hit.title} (${hit.score}%): <${hit.url}>`)].join("\n")];
  const first = matches[0];
  if (first && first.score > 80 && first.body) {
    messages.push(`**${first.title}**\n${first.body.replaceAll("\n\n", "\n")}`);
  }
  return messages;
}
