from unittest.mock import MagicMock

import discord


class AsyncMock(MagicMock):
    async def __call__(self, *args, **kwargs):
        return super().__call__(*args, **kwargs)


class MockGuild:
    def __init__(self, id):
        self.id = id


class MockChannel:
    def __init__(self, channel_id=123456789, send=None):
        self.id = channel_id
        self.send = send if send is not None else AsyncMock()
        self.guild = MockGuild(123456789)


class MockAuthor(discord.Member):
    """A guild member without Discord state; subclasses Member so isinstance checks pass."""

    def __init__(self, name):
        self._name = name
        self.guild = MockGuild(123456789)

    @property
    def name(self):
        return self._name

    @property
    def mention(self):
        return f"@{self._name}"

    def __hash__(self):
        return hash(self._name)

    def __eq__(self, other):
        return str(self) == other

    def __str__(self):
        return f"{self._name}#123456789"


class MockMessage:
    def __init__(self, author, content="foobar", channel=None, add_reaction=None, guild=None):
        self.content = content
        self.author = author
        self.channel = channel if channel is not None else MockChannel()
        self.guild = guild if guild is not None else MockGuild(123456789)
        self.add_reaction = add_reaction if add_reaction is not None else AsyncMock()
