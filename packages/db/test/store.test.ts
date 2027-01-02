import type { CheckState } from "@dsabot/rules";
import { sql } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, onTestFinished, test, vi } from "vitest";
import { regelwiki, webSession, wurfergebnis, wurftabelle } from "../src/schema.ts";
import { PgStore, PgWikiSearch, STATISTICS_LIMIT } from "../src/store.ts";
import { startDatabase, type TestDatabase } from "../src/testing.ts";
import {
  createWebSession,
  deleteWebSession,
  findWebSession,
  listenForWebCommands,
  permittedChannels,
  sendWebCommand,
  type WebCommand,
} from "../src/web.ts";

let database: TestDatabase;
let store: PgStore;
beforeAll(async () => {
  database = await startDatabase();
  store = new PgStore(database.db);
  return database.stop;
});
beforeEach(async () => {
  await database.reset();
});

const at = new Date("2026-01-01T12:00:00.123Z");

test("a lost idle connection is logged and does not crash", () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  onTestFinished(() => error.mockRestore());
  database.pool.emit("error", new Error("terminated"));
  expect(error).toHaveBeenCalled();
});

describe("channels", () => {
  test("are permitted between add and remove", async () => {
    expect(await store.isPermitted("4711")).toBe(false);
    await store.addChannel({ id: "4711", server: "1", addedAt: at, addedBy: "Alrik" });
    expect(await store.isPermitted("4711")).toBe(true);
    expect(await store.isPermitted("4712")).toBe(false);
    await store.removeChannel("4711");
    expect(await store.isPermitted("4711")).toBe(false);
  });
});

describe("notes", () => {
  const lep = {
    key: "LeP",
    server: "1",
    value: 30n,
    changedAt: at,
    changedBy: "Alrik",
    owner: null,
    ownerName: null,
    isPrivate: false,
  };

  test("round-trip the full int64 range", async () => {
    await store.putNote({ ...lep, value: 2n ** 63n - 1n });
    await store.putNote({ ...lep, key: "min", value: -(2n ** 63n) });
    expect((await store.findNote("LeP", "1", null))?.value).toBe(2n ** 63n - 1n);
    expect((await store.findNote("min", "1", null))?.value).toBe(-(2n ** 63n));
  });

  test("keep times in UTC whatever the time zone", async () => {
    await store.putNote(lep);
    const raw = await database.db.execute(sql`SELECT changed_at::text AS t FROM note`);
    expect(raw.rows[0]).toEqual({ t: "2026-01-01 12:00:00.123" });
    expect((await store.findNote("LeP", "1", null))?.changedAt).toEqual(at);
  });

  test("are replaced by key, server and owner, and keep their id", async () => {
    const own = { ...lep, owner: "42", ownerName: "Ælfrida", isPrivate: true };
    const ids: number[] = [];
    for (const note of [lep, { ...lep, server: "2" }, own]) {
      const { id } = await store.putNote(note);
      const changed = { ...note, id, value: 25n };
      expect(await store.putNote({ ...note, value: 25n })).toEqual(changed);
      expect(await store.getNote(id)).toEqual(changed);
      expect(await store.findNote("LeP", note.server, note.owner)).toEqual(changed);
      ids.push(id);
    }
    await store.deleteNote(ids[0] as number);
    expect(await store.listNotes("1")).toEqual([{ ...own, id: ids[2], value: 25n }]);
    expect(await store.listNotes("2")).toHaveLength(1);
  });

  test("are listed per server by time, then key by code point", async () => {
    const later = new Date(at.getTime() + 1000);
    for (const [key, changedAt] of [
      ["b", at],
      ["B", at],
      ["a", later],
      ["Ä", at],
    ] as const) {
      await store.putNote({ ...lep, key, changedAt });
    }
    await store.putNote({ ...lep, server: "2" });
    expect((await store.listNotes("1")).map((n) => n.key)).toEqual(["B", "b", "Ä", "a"]);
  });
});

test("Schips are kept per user and server", async () => {
  expect(await store.getSchips("42", "1")).toBeNull();
  for (const value of [3, 2]) await store.setSchips("42", "1", value);
  await store.setSchips("42", "2", 5);
  expect([await store.getSchips("42", "1"), await store.getSchips("42", "2")]).toEqual([2, 5]);
});

test("the last check of a user on a server is replaced and keeps its message", async () => {
  const check: CheckState = {
    kind: "AttributeCheck",
    attributes: [12],
    modifier: 0,
    comment: "Klettern",
    dice: { rolls: [20], confirmation: 7 },
  };
  const message = { channelId: "4711", messageId: "1" };
  const others = [
    { userId: "42", server: "2", check, message: null },
    { userId: "7", server: "1", check, message: null },
  ];
  for (const { userId, server } of others) await store.putLastCheck(userId, server, check);
  expect(await store.getLastCheck("42", "1")).toBeNull();
  await store.putLastCheck("42", "1", check);
  await store.setLastMessage("42", "1", message);
  await store.putLastCheck("42", "1", { ...check, modifier: -1 });
  const last = { userId: "42", server: "1", check: { ...check, modifier: -1 }, message };
  expect(await store.getLastCheck("42", "1")).toEqual(last);
  for (const other of others) expect(await store.getLastCheck(other.userId, other.server)).toEqual(other);
  await store.setLastMessage("42", "1", null);
  expect((await store.getLastCheck("42", "1"))?.message).toBeNull();
});

describe("statistics", () => {
  const roll = { user: "Alrik", rollType: "Skill", rolls: [1, 20, 7], sides: 20, server: "1", createdAt: at };

  test("are stored per server", async () => {
    await store.saveStatistic(roll);
    await store.saveStatistic({ ...roll, server: "2", sides: 6, rolls: [6] });
    expect(await store.statistics("1")).toEqual([
      { sides: 20, roll: 1, count: 1 },
      { sides: 20, roll: 7, count: 1 },
      { sides: 20, roll: 20, count: 1 },
    ]);
  });

  test("are counted per die and face", async () => {
    await store.saveStatistic(roll);
    await store.saveStatistic({ ...roll, rolls: [7, 7] });
    await store.saveStatistic({ ...roll, sides: 6, rolls: [] });
    expect(await store.statistics("1")).toEqual([
      { sides: 20, roll: 1, count: 1 },
      { sides: 20, roll: 7, count: 3 },
      { sides: 20, roll: 20, count: 1 },
    ]);
  });

  test("drop the oldest rows above the limit, with headroom", async () => {
    await database.db.execute(sql`
      INSERT INTO statistic ("user", roll_type, rolls, sides, server, created_at)
      SELECT 'Alrik', 'Skill', '{1}', 20, '1', now() FROM generate_series(1, ${STATISTICS_LIMIT + 10})`);
    await store.saveStatistic(roll);
    const rows = await database.db.execute(sql`SELECT count(*)::int AS n, min(id) AS low FROM statistic`);
    // 10 rows above the limit, so ids up to 1 + 10 + 100 go.
    expect(rows.rows[0]).toEqual({ n: STATISTICS_LIMIT + 10 - 111 + 1, low: 112 });
    await store.saveStatistic(roll);
    const again = await database.db.execute(sql`SELECT count(*)::int AS n FROM statistic`);
    expect(again.rows[0]).toEqual({ n: STATISTICS_LIMIT + 10 - 111 + 2 });
  });
});

describe("wiki search", () => {
  const seen = new Date("2026-12-01T00:00:00Z");
  const page = (title: string, body: string, parents: string[], removedAt: Date | null = null) =>
    database.db
      .insert(regelwiki)
      .values({ url: `https://example.org/${title}`, title, body, parents, lastSeen: seen, removedAt });

  beforeEach(async () => {
    await page("Ausweichen", "Ausweichen ist eine Verteidigung.\n\nWer ausweicht, bewegt sich.", ["Kampf"]);
    await page("Attacke", "Die Attacke greift an.\n\nGegen eine Attacke hilft Ausweichen.", ["Kampf"]);
    await page("Kampf", "Kampfregeln.", []);
  });

  test("ranks titles by word similarity", async () => {
    const hits = await new PgWikiSearch(database.db).find("Ausweichen", false);
    expect(hits[0]).toMatchObject({ title: "Ausweichen", score: 100 });
    expect(hits).toHaveLength(3);
  });

  test("lists the shorter of equally similar titles first", async () => {
    for (const title of ["Stille Finte", "Wilde Finte", "Rote Finte", "Neue Finte", "Alte Finte", "Finte", "Eine Finte"]) {
      await page(title, "", []);
    }
    const hits = await new PgWikiSearch(database.db).find("Finte", false);
    expect(hits.map((h) => h.title.length)).toEqual([5, 10, 10, 10, 10]);
  });

  test("ranks bodies by occurrences and scores the share of sections", async () => {
    const hits = await new PgWikiSearch(database.db).find("ausweich", true);
    expect(hits.map((h) => [h.title, h.score])).toEqual([
      ["Ausweichen", 100],
      ["Attacke", 50],
    ]);
  });

  test("leaves out removed pages", async () => {
    await page("Ausweichen II", "Ausweichen ist abgeschafft.", ["Kampf"], seen);
    const titles = await new PgWikiSearch(database.db).find("Ausweichen II", false);
    expect(titles.map((h) => h.title)).not.toContain("Ausweichen II");
    const bodies = await new PgWikiSearch(database.db).find("abgeschafft", true);
    expect(bodies).toEqual([]);
  });

  test("finds nothing in bodies for an empty term", async () => {
    expect(await new PgWikiSearch(database.db).find("", true)).toEqual([]);
  });

  test("takes the term literally", async () => {
    await page("Formel", "Schaden (1W6+2) TP", []);
    const search = new PgWikiSearch(database.db);
    expect((await search.find("(1W6+2)", true)).map((h) => h.title)).toEqual(["Formel"]);
    expect(await search.find("a.t.c", true)).toEqual([]);
  });

  test("lists titles with the term in them, those that start with it first", async () => {
    await page("Anderes Ausweichen", "", []);
    await page("Ausweichen II", "", [], seen);
    const search = new PgWikiSearch(database.db);
    expect(await search.titles("AUS")).toEqual(["Ausweichen", "Anderes Ausweichen"]);
    expect(await search.titles("")).toHaveLength(4);
  });
});

test("a roll table is found by its page and keeps the order of its results", async () => {
  const url = "https://example.org/Patzer";
  await database.db.insert(regelwiki).values({ url, title: "Patzer", body: "", parents: [], lastSeen: at });
  const [table] = await database.db.insert(wurftabelle).values({ url, name: "Patzer", art: "patzer" }).returning();
  const eintragId = table?.id ?? 0;
  const first = { kategorie: null, von: 2, bis: 12, name: "Sturz", text: "Du fällst." };
  const second = { kategorie: "Sturz", von: 1, bis: 20, name: null, text: "Du fällst weich." };
  await database.db.insert(wurfergebnis).values([
    { eintragId, nr: 1, ...second },
    { eintragId, nr: 0, ...first },
  ]);
  const search = new PgWikiSearch(database.db);
  expect(await search.rollTable(url)).toEqual([first, second]);
  expect(await search.rollTable("https://example.org/Kampf")).toEqual([]);
});

describe("web", () => {
  const session = { userId: "42", name: "Alrik", avatar: null, servers: [{ id: "1", name: "Gareth" }], expiresAt: at };

  test("sessions are found until they expire", async () => {
    const old = await createWebSession(database.db, session, new Date(at.getTime() - 1000));
    expect(await findWebSession(database.db, old, new Date(at.getTime() - 1))).toMatchObject(session);
    expect(await findWebSession(database.db, old, at)).toBeNull();
    const token = await createWebSession(database.db, { ...session, expiresAt: new Date(at.getTime() + 1000) }, at);
    const rows = await database.db.select().from(webSession);
    expect(rows).toHaveLength(1);
    const id = rows[0]?.id ?? "";
    expect(await findWebSession(database.db, id, at)).toBeNull();
    await deleteWebSession(database.db, id);
    expect(await findWebSession(database.db, token, at)).toBeNull();
  });

  test("permitted channels are those of the given servers", async () => {
    await store.addChannel({ id: "4711", server: "1", addedAt: at, addedBy: "Alrik" });
    await store.addChannel({ id: "4712", server: "2", addedAt: at, addedBy: "Alrik" });
    expect((await permittedChannels(database.db, ["1", "3"])).map((c) => c.id)).toEqual(["4711"]);
  });

  test("commands reach the listener", async () => {
    const received = Promise.withResolvers<WebCommand>();
    const release = await listenForWebCommands(database.pool, received.resolve, received.reject);
    onTestFinished(release);
    const command = { userId: "42", channelId: "4711", name: "w", options: { wurf: "1d6" }, text: "/w wurf:1d6" };
    await sendWebCommand(database.db, command);
    expect(await received.promise).toEqual(command);
  });
});
