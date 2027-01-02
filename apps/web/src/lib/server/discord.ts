import { required } from "./env.ts";

const API = "https://discord.com/api/v10";
const USER_AGENT = "DiscordBot (https://dsa.flori-richter.de, 1)";

const redirectUri = (url: URL): string => new URL("/auth/callback", url).href;

export function authorizeUrl(url: URL, state: string): string {
  const params = new URLSearchParams({
    client_id: required("DISCORD_CLIENT_ID"),
    response_type: "code",
    scope: "identify guilds",
    redirect_uri: redirectUri(url),
    state,
  });
  return `https://discord.com/oauth2/authorize?${params}`;
}

export async function accessToken(code: string, url: URL): Promise<string> {
  const credentials = btoa(`${required("DISCORD_CLIENT_ID")}:${required("DISCORD_CLIENT_SECRET")}`);
  const token = await requestDiscord<{ access_token: string }>("/oauth2/token", `Basic ${credentials}`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri(url) }),
  });
  return token.access_token;
}

export async function requestDiscord<T>(path: string, authorization: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { ...init, headers: { authorization, "user-agent": USER_AGENT } });
  if (!response.ok) throw new Error(`Discord answered ${response.status} to ${path}`, { cause: response.status });
  return response.json() as Promise<T>;
}

const CACHE_MS = 60_000;
const cache = new Map<string, Promise<unknown>>();

/** Asks as the bot, at most once a minute to spare its rate limit. Null for what does not exist or the bot may not see. */
export function askAsBot<T>(path: string): Promise<T | null> {
  const cached = cache.get(path);
  if (cached) return cached as Promise<T | null>;
  const answer = requestDiscord<T>(path, `Bot ${required("DISCORD_TOKEN")}`).catch((error) => {
    if (error.cause === 403 || error.cause === 404) return null;
    cache.delete(path);
    throw error;
  });
  cache.set(path, answer);
  setTimeout(() => cache.delete(path), CACHE_MS).unref();
  return answer;
}

export function avatarUrl({ userId, avatar }: { userId: string; avatar: string | null }): string {
  return avatar
    ? `https://cdn.discordapp.com/avatars/${userId}/${avatar}.png?size=64`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(userId) >> 22n) % 6n}.png`;
}
