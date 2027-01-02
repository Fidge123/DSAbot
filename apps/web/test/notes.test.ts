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
    const [, userId] = /guilds\/\d+(?:\/members\/(\w+))?$/.exec(url) ?? [];
    const member = MEMBERS[userId ?? ""];
    if (userId && !member) return new Response(null, { status: 404 });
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

test("someone who leaves the server loses access within a minute", async () => {
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  MEMBERS.leaver = { roles: [] };
  expect((await call("GET", "leaver")).status).toBe(200);
  delete MEMBERS.leaver;
  vi.advanceTimersByTime(60_000);
  expect((await call("GET", "leaver")).status).toBe(403);
  vi.useRealTimers();
});

/** The id of a new note, and its state as the page sends it back. */
async function create(userId: string, note: typeof gold) {
  const { body } = await call("POST", userId, note);
  return { id: body.id as number, loaded: { value: note.value, access: note.access } };
}

test("a group note is changed and deleted by everyone", async () => {
  const { id, loaded } = await create("alrik", { ...gold, name: " Gold Truhe" });
  expect((await call("POST", "rondra", { ...gold, name: "Gold_Truhe" })).status).toBe(409);
  expect((await call("PUT", "rondra", { id, value: 7, access: "group", loaded })).status).toBe(200);
  const note = { id, name: "Gold_Truhe", ownerName: null, value: 7, access: "group", mayChange: true };
  expect((await call("GET", "alrik")).body).toEqual([note]);
  const change = { id, loaded: { ...loaded, value: 7 } };
  expect((await call("DELETE", "rondra", change)).status).toBe(204);
  expect((await call("DELETE", "rondra", change)).status).toBe(404);
});

test("a note that changed since the page loaded it is neither overwritten nor deleted", async () => {
  const { id, loaded } = await create("alrik", { ...gold, access: "public" });
  const change = { id, value: 9, access: "private" };
  expect((await call("PUT", "alrik", { ...change, loaded })).status).toBe(200);
  for (const stale of [loaded, { value: 9, access: "public" }, { value: 5, access: "private" }, undefined]) {
    expect((await call("PUT", "alrik", { ...change, loaded: stale })).status).toBe(409);
    expect((await call("DELETE", "alrik", { id, loaded: stale })).status).toBe(409);
  }
});

test.each([
  ["public", 403],
  ["private", 404],
])("a %s note is changed only by its owner and admins", async (access, refused) => {
  const { id, loaded } = await create("alrik", { ...gold, access });
  const change = { id, value: 5, access, loaded };
  const seen = { id, name: "Gold", ownerName: "alrik", value: 5, access };
  expect((await call("GET", "rondra")).body).toEqual(access === "public" ? [{ ...seen, mayChange: false }] : []);
  expect((await call("PUT", "rondra", change)).status).toBe(refused);
  expect((await call("DELETE", "rondra", change)).status).toBe(refused);
  expect((await call("PUT", "alrik", { ...change, access: "group" })).status).toBe(400);
  for (const userId of ["admin", "owner", "alrik"]) {
    expect((await call("PUT", userId, change)).status).toBe(200);
    expect((await call("GET", userId)).body).toEqual([{ ...seen, mayChange: true }]);
  }
  await create("rondra", { ...gold, access });
  expect((await call("DELETE", "admin", change)).status).toBe(204);
  expect((await call("GET", "admin")).body).toMatchObject([{ name: "Gold", ownerName: "rondra" }]);
});

test("a note of another server is not found", async () => {
  const note = { key: "Gold", server: "2", value: 5n, owner: null, ownerName: null, isPrivate: false };
  const { id } = await new PgStore(database.db).putNote({ ...note, changedAt: new Date(), changedBy: "x" });
  expect((await call("DELETE", "admin", { id, loaded: { value: 5, access: "group" } })).status).toBe(404);
});

test.each([
  { ...gold, value: 1.5 },
  { ...gold, value: 1_000_001 },
  { ...gold, access: "toString" },
  { ...gold, name: " " },
])("%o is refused", async (note) => {
  expect((await call("POST", "alrik", note)).status).toBe(400);
});
