import { connect, createWebSession, PgStore } from "@dsabot/db";
import { CASES, NOT_SUMMONED } from "./cases.ts";
import { Rest, sleep } from "./rest.ts";
import { Mismatch, Runner } from "./run.ts";

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set`);
    process.exit(2);
  }
  return value;
}

const rest = new Rest(required("E2E_DRIVER_TOKEN"));
const { id: botId } = await new Rest(required("E2E_BOT_TOKEN")).me();
const channelId = required("E2E_CHANNEL_ID");
const websiteUrl = required("E2E_WEBSITE_URL");
const { db, pool } = connect(required("DATABASE_URL"));

/** Does what /summon does, because a bot like the driver cannot use slash commands. */
async function summon(): Promise<void> {
  const { guild_id: server } = await rest.request<{ guild_id: string }>("GET", `/channels/${channelId}`);
  await new PgStore(db).addChannel({ id: channelId, server, addedAt: new Date(), addedBy: "e2e" });
}

/** Opens the website, its list of notes and sends a command as the driver, whose session skips the login with Discord. */
async function checkWebsite(): Promise<void> {
  const driver = await rest.me();
  const channel = await rest.request<{ name: string; guild_id: string; last_message_id: string }>(
    "GET",
    `/channels/${channelId}`,
  );
  const now = new Date();
  const session = {
    userId: driver.id,
    name: driver.username,
    avatar: null,
    servers: [{ id: channel.guild_id, name: "E2E" }],
    expiresAt: new Date(now.getTime() + 60_000),
  };
  const token = await createWebSession(db, session, now);

  const headers = { cookie: `session=${token}`, "content-type": "application/json" };
  const page = await (await fetch(websiteUrl, { headers })).text();
  if (!page.includes(`E2E #${channel.name}`)) throw new Mismatch(`the website does not list the channel #${channel.name}`);

  const notes = await fetch(new URL(`/notes/${channel.guild_id}`, websiteUrl), { headers });
  if (notes.status !== 200) throw new Mismatch(`the website answered ${notes.status} to the list of notes`);

  const body = JSON.stringify({ channelId, name: "w", options: { wurf: "1d6" } });
  const { status } = await fetch(new URL("/send", websiteUrl), { method: "POST", headers, body });
  if (status !== 204) throw new Mismatch(`the website answered ${status} to a command`);

  const answer = new RegExp(`^> /w wurf:1d6\\n<@${driver.id}> \\n1d6: \\[\\d\\]\\nErgebnis: \\*\\*\\d\\*\\*$`);
  for (let attempt = 0; attempt < 20; attempt++) {
    const messages = await rest.after(channelId, channel.last_message_id);
    if (messages.some(({ author, content }) => author.id === botId && answer.test(content))) return;
    await sleep(1000);
  }
  throw new Mismatch("the bot did not answer the command from the website");
}

const runner = new Runner(rest, { channelId, sleep });
try {
  await runner.run([NOT_SUMMONED]);
  await summon();
  await runner.run(CASES);
  await checkWebsite();
  console.log("  ✓ the notes and a command on the website");
  await pool.end();
  console.log("All cases passed.");
} catch (error) {
  console.error(error instanceof Mismatch ? `✗ ${error.message}` : error);
  process.exit(1);
}
