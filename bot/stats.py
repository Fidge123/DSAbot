import re
from collections import Counter
from datetime import datetime

from discord import Member, Message
from pony import orm

from bot.persistence import db, utcnow
from bot.response import Response


class Statistic(db.Entity):  # ty: ignore[unsupported-base]
    id = orm.PrimaryKey(int, auto=True)
    user = orm.Required(str)
    roll_type = orm.Required(str)
    rolls = orm.Required(orm.IntArray)
    sides = orm.Required(int)
    server = orm.Required(str)
    created_at = orm.Required(datetime)


@orm.db_session
def save_check(
    user: Member,
    roll_type: str,
    rolls: list[int],
    sides: int,
):
    rowcount = Statistic.select().count()
    limit = 2000
    delete_rows = rowcount - limit

    if delete_rows > 0:
        oldest = Statistic.select().order_by(Statistic.id).first()
        threshold = oldest.id + delete_rows + 100
        Statistic.select(lambda s: s.id <= threshold).delete(bulk=True)

    return Statistic(
        user=str(user),
        roll_type=roll_type,
        rolls=rolls,
        sides=sides,
        server=str(user.guild.id),
        created_at=utcnow(),
    )


@orm.db_session
def statistics_to_str(server: str) -> str:
    counts: dict[int, Counter[int]] = {}
    for check in Statistic.select(server=str(server)):
        counts.setdefault(check.sides, Counter()).update(check.rolls)

    if not counts:
        raise RuntimeError

    results = []
    for side, counter in sorted(counts.items()):
        result_string = f"W{side}:\n"
        for i in range(1, side + 1):
            result_string += f"{i:2} -> {counter[i]}\n"
        results.append(result_string)
    return "\n\n".join(results)


def get_statistics(user: Member) -> str:
    try:
        return f"\n```{statistics_to_str(str(user.guild.id))}```"
    except RuntimeError:
        return " Keine Würfelergebnisse gespeichert."


def create_response(m: Message) -> Response | None:
    author = m.author
    if not isinstance(author, Member):
        return None

    get_match = re.search(r"^(stats)$", m.content, re.IGNORECASE)
    if get_match:
        return Response(m.channel.send, author.mention + get_statistics(author))

    return None
