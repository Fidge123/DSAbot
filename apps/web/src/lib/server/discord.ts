import { required } from "./env.ts";

const API = "https://discord.com/api/v10";

export interface DiscordUser {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

export interface Guild {
  id: string;
  name: string;
}

export function authorizeUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: required("DISCORD_CLIENT_ID"),
    response_type: "code",
    scope: "identify guilds",
    redirect_uri: redirectUri,
    state,
  });
  return `${API}/oauth2/authorize?${params}`;
}

export async function accessToken(code: string, redirectUri: string): Promise<string> {
  const credentials = btoa(`${required("DISCORD_CLIENT_ID")}:${required("DISCORD_CLIENT_SECRET")}`);
  const token = await call<{ access_token: string }>("/oauth2/token", `Basic ${credentials}`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirectUri }),
  });
  return token.access_token;
}

export function currentUser(token: string): Promise<DiscordUser> {
  return call("/users/@me", `Bearer ${token}`);
}

export function guilds(token: string): Promise<Guild[]> {
  return call("/users/@me/guilds", `Bearer ${token}`);
}

/** The names of a server's channels, read with the bot's token. */
export async function channelNames(serverId: string): Promise<Map<string, string>> {
  const channels = await call<{ id: string; name: string }[]>(
    `/guilds/${serverId}/channels`,
    `Bot ${required("DISCORD_TOKEN")}`,
  );
  return new Map(channels.map(({ id, name }) => [id, name]));
}

export function avatarUrl({ userId, avatar }: { userId: string; avatar: string | null }): string {
  return avatar
    ? `https://cdn.discordapp.com/avatars/${userId}/${avatar}.png?size=64`
    : `https://cdn.discordapp.com/embed/avatars/${(BigInt(userId) >> 22n) % 6n}.png`;
}

async function call<T>(path: string, authorization: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, { ...init, headers: { authorization } });
  if (!response.ok) throw new Error(`Discord answered ${response.status} to ${path}`);
  return response.json() as Promise<T>;
}
