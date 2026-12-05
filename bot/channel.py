from datetime import datetime

from discord import Guild, Message
from pony import orm

from bot.persistence import db, utcnow
from bot.response import Response


class Channel(db.Entity):  # ty: ignore[unsupported-base]
    id = orm.PrimaryKey(str)
    server = orm.Required(str)
    added_at = orm.Required(datetime)
    added_by = orm.Required(str)


@orm.db_session
def is_permitted(channel_id) -> bool:
    return Channel.exists(id=str(channel_id))


@orm.db_session
def _add_channel(message: Message, guild: Guild):
    Channel(
        id=str(message.channel.id),
        server=str(guild.id),
        added_at=utcnow(),
        added_by=str(message.author),
    )


async def add_channel(message: Message, guild: Guild):
    if not is_permitted(message.channel.id) and message.content == "SUMMON":
        _add_channel(message, guild)
        await message.channel.send("I'm listening for rolls here!")


@orm.db_session
def create_response(message: Message) -> Response | None:
    if "SUMMON" == message.content:
        return Response(message.channel.send, "I am already listening")

    if "BEGONE" == message.content:
        Channel.get(id=str(message.channel.id)).delete()
        return Response(message.channel.send, "I have left")

    return None
