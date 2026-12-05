import re
from functools import reduce

from discord import Member, Message

from bot import note
from bot.checks import AttributeCheck, CumulativeCheck, GenericCheck, SkillCheck
from bot.response import Response

lastCheck: dict[int, GenericCheck] = {}
fate_regex = re.compile(r"^(s?chips?|fate)\ (?P<reroll>((r|reroll\ ?)|(k|keep\ ?))+)$", re.IGNORECASE)
aptitude_regex = re.compile(r"^(begabung|aptitude)\ (?P<reroll>[1-3])$", re.IGNORECASE)
incompetence_regex = re.compile(r"^(unfaehig|unfähig|incompetence|incompetent)$", re.IGNORECASE)
retry_regex = re.compile(r"retry", re.IGNORECASE)
repeat_regex = re.compile(r"repeat", re.IGNORECASE)
force_regex = re.compile(r"force", re.IGNORECASE)


def create_check(author: Member, content: str) -> GenericCheck | None:
    for Check in [CumulativeCheck, SkillCheck, AttributeCheck, GenericCheck]:
        try:
            return Check(author, content)
        except ValueError:
            pass

    return None


def handle_fate(content: str, author: Member) -> str | None:
    match = fate_regex.search(content)
    if not match:
        return None

    note_id = f"schips_{author!s}"
    n = note.get_note(note_id, author.guild.id)
    check = lastCheck[hash(author)]

    if check.data["rolls"].botch:
        return " Einsatz von Schips nicht erlaubt"
    if isinstance(check, CumulativeCheck):
        return " Einsatz von Schips bei Sammelproben (bisher) nicht unterstützt"
    if not n:
        n = note.create_note(note_id, True, 3, author)
    if n.value == 0:
        return " Keine Schips übrig!"
    note.create_note(note_id, False, -1, author)

    for i, schip in enumerate(schip_split(match.group("reroll"))):
        if schip:
            check.data["rolls"].reroll(i)
    return str(check)


def handle_aptitude(content: str, author: Member) -> str | None:
    match = aptitude_regex.search(content)
    if not match:
        return None

    check = lastCheck[hash(author)]

    if check.data["rolls"].botch:
        return " Einsatz von Begabung nicht erlaubt"
    if isinstance(check, CumulativeCheck):
        return " Einsatz von Begabung bei Sammelproben (bisher) nicht unterstützt"

    check.data["rolls"].reroll(int(match.group("reroll")) - 1, True)

    return str(check)


def find_best(prev_data, curr_data):
    _, (prev_roll, prev_att) = prev_data
    _, (curr_roll, curr_att) = curr_data

    if prev_roll < curr_roll:
        return prev_data
    if prev_roll > curr_roll:
        return curr_data
    if prev_att < curr_att:
        return prev_data
    if prev_att > curr_att:
        return curr_data
    return prev_data


def handle_incompetence(content: str, author: Member) -> str | None:
    match = incompetence_regex.search(content)
    if not match:
        return None

    check = lastCheck[hash(author)]

    if isinstance(check, CumulativeCheck):
        return " Einsatz von Unfähig bei Sammelproben (bisher) nicht unterstützt"

    best_index, _ = reduce(find_best, enumerate(zip(check.data["rolls"], check.data["EAV"])))

    check.data["rolls"].reroll(best_index)

    return str(check)


def handle_retry(content: str, author: Member) -> str | None:
    match = retry_regex.search(content)
    if not match:
        return None

    check = lastCheck[hash(author)]
    if isinstance(check, CumulativeCheck):
        check._initial_mod -= 1
    else:
        check.data["modifier"] -= 1
    check.recalculate()
    return str(check)


def handle_repeat(content: str, author: Member) -> str | None:
    match = repeat_regex.search(content)
    if not match:
        return None
    check = lastCheck[hash(author)]
    check.recalculate()
    return str(check)


def handle_force(content: str, author: Member) -> str | None:
    match = force_regex.search(content)
    if match:
        check = lastCheck[hash(author)]
        if isinstance(check, SkillCheck):
            check.force()
            return str(check)
    return None


def schip_split(input_string: str) -> list[bool]:
    input_string = re.sub(r"reroll\ ?", "r", input_string, flags=re.IGNORECASE)
    input_string = re.sub(r"keep\ ?", "k", input_string, flags=re.IGNORECASE)
    return [letter == "r" for letter in input_string]


def create_response(message: Message) -> Response | None:
    author = message.author
    if not isinstance(author, Member):
        return None
    content = message.content
    check = create_check(author, content)

    if check:
        lastCheck[hash(author)] = check
        return Response(message.channel.send, author.mention + str(check))

    if hash(author) in lastCheck:
        for handle in [
            handle_fate,
            handle_aptitude,
            handle_incompetence,
            handle_retry,
            handle_repeat,
            handle_force,
        ]:
            response = handle(content, author)
            if response:
                return Response(message.channel.send, author.mention + response)

    return None
