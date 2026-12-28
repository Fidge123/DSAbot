import { required } from "./env.ts";

const API = "https://discord.com/api/v10";
const USER_AGENT = "DiscordBot (https://dsa.flori-richter.de, 1)";

export const redirectUri = (url: URL): string => new URL("/auth/callback", url).href;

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

export function avatarUrl({ userId, avatar }: { userId: string; avatar: string | null }): string {
  return avatar
    ? `https://cdn.discordapp.com/avatars/${userId}/${avatar}.png?size=64`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(userId) >> 22n) % 6n}.png`;
}
