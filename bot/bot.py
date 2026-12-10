import os
import random

import discord

from bot import channel, check, dice_roll, health, hit_zone, note, persistence, stats, wiki

TOKEN = os.getenv("DISCORD_TOKEN")
intents = discord.Intents.default()
intents.message_content = True
client = discord.Client(intents=intents)
random.seed()


@client.event
async def on_ready() -> None:
    persistence.on_ready()
    health.set_connected(True)
    health.start_heartbeat()
    print(f"{client.user} has connected to Discord!")


@client.event
async def on_resumed() -> None:
    health.set_connected(True)


@client.event
async def on_disconnect() -> None:
    health.set_connected(False)


@client.event
async def on_message(message: discord.Message) -> None:
    # Ignore our own messages and everything outside of servers (DMs, group DMs).
    if message.author == client.user or message.guild is None:
        return

    if not channel.is_permitted(message.channel.id):
        await channel.add_channel(message, message.guild)
        return

    if message.content == "DIE" and message.author == (await client.application_info()).owner:
        await message.add_reaction("\U0001f480")
        await message.channel.send("I shall die.")
        await client.close()
        return

    if message.content.lower() == "help":
        await message.channel.send(message.author.mention + " Würfelhelfer: https://fidge123.github.io/DSAbot/")
        return

    for create_response in [
        channel.create_response,
        check.create_response,
        note.create_response,
        wiki.create_response,
        hit_zone.create_response,
        stats.create_response,
        dice_roll.create_response,
    ]:
        response = create_response(message)
        if response:
            await response.send()
            return


def run() -> None:
    if not TOKEN:
        raise SystemExit("DISCORD_TOKEN is not set, see README.md")
    # A restarted container keeps /tmp, so a file from before the restart could pass the check.
    health.set_connected(False)
    client.run(TOKEN)
