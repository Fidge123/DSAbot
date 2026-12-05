import re

from discord import Member, Message
from pyparsing import ParseBaseException

from bot.response import Response
from bot.stats import save_check
from bot.string_math import calc


def parse(message: str) -> re.Match | None:
    return re.search(
        r"""
            ^!?\ ?                                # Optional exclamation mark
            (?P<calc>([0-9\+\-\*\/\(\)dw\ ]+))\ ? # The calculation string captured as `calc`
            (?P<comment>.*?)$                     # Anything else is lazy-matched as a comment
        """,
        message,
        re.VERBOSE | re.IGNORECASE,
    )


def create_response(message: Message) -> Response | None:
    author = message.author
    regex_result = parse(message.content)
    if regex_result and isinstance(author, Member):
        try:
            result, rolls = calc(regex_result.group("calc") or "0")

            response = " {comment}\n{results}\nErgebnis: **{FP}**".format(
                comment=regex_result.group("comment").strip(),
                results=(" ").join(
                    [
                        f"{len(roll_list)}d{sides}: [{' + '.join([str(roll) for roll in roll_list])}]"
                        for sides, roll_list in rolls
                    ]
                ),
                FP=int(result),
            )

            for sides, roll_list in rolls:
                save_check(
                    author,
                    "DiceRoll",
                    [int(roll) for roll in roll_list],
                    sides,
                )

            return Response(message.channel.send, author.mention + response)
        except ParseBaseException, ArithmeticError, ValueError:  # invalid or impossible roll
            return None

    return None
