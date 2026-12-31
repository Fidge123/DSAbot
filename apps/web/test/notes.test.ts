import { PgStore, type WebSession } from "@dsabot/db";
import { startDatabase, type TestDatabase } from "@dsabot/db/testing";
import { afterAll, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { DELETE, GET, POST, PUT } from "../src/routes/notes/[server]/+server.ts";

const HANDLERS = { GET, POST, PUT, DELETE };
const LATER = "2999-01-01T00:00:00Z";
const MEMBERS: Record<string, object> = {
  alrik: { roles: [] },
  rondra: { roles: ["player"] },
  admin: { roles: ["admin"] },
  owner: { roles: [] },
  pending: { roles: [], pending: true },
  muted: { roles: [], communication_disabled_until: LATER },
};
const GUILD = {
  owner_id: "owner",
  roles: [
    { id: "1", permissions: "1024" },
    { id: "player", permissions: "2048" },
    { id: "admin", permissions: "8" },
  ],
};

let database: TestDatabase;
beforeAll(async () => {
  database = await startDatabase();
  vi.stubEnv("DATABASE_URL", database.container.getConnectionUri());
  vi.stubEnv("DISCORD_TOKEN", "token");
  vi.stubGlobal("fetch", async (url: string) => {
    const [, server, userId] = /guilds\/(\d+)(?:\/members\/(\w+))?$/.exec(url) ?? [];
    const member = MEMBERS[userId ?? ""];
    if (server !== "1" || (userId && !member)) return new Response(null, { status: 404 });
    return Response.json(userId ? { user: { username: userId }, ...member } : GUILD);
  });
});
afterAll(() => database.stop());

beforeEach(async () => {
  await database.reset();
  const store = new PgStore(database.db);
  for (const server of ["1", "2"]) await store.addChannel({ id: `c${server}`, server, addedAt: new Date(), addedBy: "admin" });
});

async function call(method: keyof typeof HANDLERS, userId: string | null, body?: object, server = "1") {
  const servers = ["1", "3"].map((id) => ({ id, name: "Gareth" }));
  const session: WebSession | null = userId
    ? { id: "", userId, name: userId, avatar: null, servers, expiresAt: new Date() }
    : null;
  const request = new Request("http://localhost/", { method: "POST", body: JSON.stringify(body ?? {}) });
  const event = { locals: { session }, params: { server }, request } as unknown as Parameters<typeof GET>[0];
  try {
    const response = await HANDLERS[method](event);
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  } catch (error) {
    return { status: (error as { status?: number }).status, body: null };
  }
}

const gold = { name: "Gold", value: 5, access: "group" };

test.each([
  ["without a login", null, "1", 401],
  ["for a server the user is not on", "alrik", "2", 403],
  ["for a server where the bot does not listen", "alrik", "3", 403],
  ["for someone who left the server since the login", "gone", "1", 403],
  ["for someone who has not accepted the server's rules", "pending", "1", 403],
  ["for someone timed out", "muted", "1", 403],
])("notes are refused %s", async (_name, userId, server, status) => {
  expect((await call("GET", userId, undefined, server)).status).toBe(status);
  expect((await call("POST", userId, gold, server)).status).toBe(status);
});

test("a group note is changed and deleted by everyone", async () => {
  expect(await call("POST", "alrik", { ...gold, name: " Gold Truhe" })).toMatchObject({ body: { name: "Gold_Truhe" } });
  const name = "Gold_Truhe";
  expect((await call("POST", "rondra", { ...gold, name })).status).toBe(409);
  expect((await call("PUT", "rondra", { ...gold, name, value: 7 })).status).toBe(200);
  expect((await call("GET", "alrik")).body).toEqual([{ name, value: 7, access: "group", mayChange: true }]);
  expect((await call("DELETE", "rondra", { name })).status).toBe(204);
  expect((await call("PUT", "alrik", { ...gold, name })).status).toBe(404);
});

test.each([
  ["public", 403, [{ ...gold, access: "public", mayChange: false }]],
  ["private", 404, []],
])("a %s note is changed only by its owner and admins", async (access, refused, seen) => {
  await call("POST", "alrik", { ...gold, access });
  expect((await call("GET", "rondra")).body).toEqual(seen);
  expect((await call("PUT", "rondra", gold)).status).toBe(refused);
  expect((await call("DELETE", "rondra", gold)).status).toBe(refused);
  for (const userId of ["admin", "owner", "alrik"]) {
    expect((await call("GET", userId)).body).toEqual([{ ...gold, access, mayChange: true }]);
    expect((await call("PUT", userId, { ...gold, access })).status).toBe(200);
  }
  expect((await call("GET", "rondra")).body).toEqual(seen);
});

test.each([
  { ...gold, value: 1.5 },
  { ...gold, value: 1_000_001 },
  { ...gold, access: "toString" },
  { ...gold, name: " " },
])("%o is refused", async (note) => {
  expect((await call("POST", "alrik", note)).status).toBe(400);
});
