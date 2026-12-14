"""Record what the Python bot answers, as fixtures for the TypeScript port.

Run with `uv run python -m test.fixtures.record` (mise: `mise run fixtures`).
Every case is a conversation in one channel: a list of messages, each with the dice it consumed and the texts the bot sent.
Dice come from a seeded generator, so the output is the same on every run; the TypeScript tests replay the recorded dice.
"""

import asyncio
import json
import random
import sys
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from pony import orm

from bot import check, note
from bot.bot import on_message
from bot.persistence import db
from test.mocks import AsyncMock, MockAuthor, MockChannel, MockMessage

OUTPUT = Path(__file__).with_name("parity.json")
NOW = datetime(2026, 1, 1, 12, 0, 0)
AUTHORS = {name: MockAuthor(name) for name in ["Alrik", "Ælfrida"]}


class Dice:
    """Replaces random.randint and records every call."""

    def __init__(self, seed: int):
        self.rng = random.Random(seed)
        self.calls: list[list[int]] = []
        self.forced: list[int] = []

    def __call__(self, low: int, high: int) -> int:
        if low > high:
            raise ValueError(f"empty range in randint({low}, {high})")
        value = self.forced.pop(0) if self.forced else self.rng.randint(low, high)
        value = min(max(value, low), high)
        self.calls.append([low, high, value])
        return value


def reset() -> None:
    check.lastCheck.clear()
    with orm.db_session:
        for entity in db.entities.values():
            entity.select().delete(bulk=True)


async def run_case(case_id: int, messages: list[tuple[str, str] | tuple[str, str, list[int]]]) -> dict:
    reset()
    dice = Dice(case_id)
    channel = MockChannel(channel_id=4711)
    recorded = []
    with (
        patch("random.randint", new=dice),
        patch("bot.note.utcnow", return_value=NOW),
        patch("bot.channel.utcnow", return_value=NOW),
        patch("bot.stats.utcnow", return_value=NOW),
    ):
        for entry in [("Alrik", "SUMMON"), *messages]:
            author_name, content = entry[0], entry[1]
            dice.forced = list(entry[2]) if len(entry) > 2 else []  # ty: ignore[index-out-of-bounds]
            dice.calls = []
            channel.send = AsyncMock()
            message = MockMessage(author=AUTHORS[author_name], content=content, channel=channel)
            error = None
            try:
                await on_message(message)  # ty: ignore[invalid-argument-type]
            except Exception as e:  # noqa: BLE001  (discord.py logs handler errors and answers nothing)
                error = type(e).__name__
            item = {
                "author": author_name,
                "content": content,
                "dice": dice.calls,
                "sent": [call.args[0] for call in channel.send.call_args_list],
            }
            if error:
                item["error"] = error
            recorded.append(item)
    return {"id": case_id, "messages": recorded}


# --- Inputs ---------------------------------------------------------------------------------------------------------

README_EXAMPLES = [
    "1d6",
    "3d20",
    "!2d13",
    "3w20",
    "3D20 +1",
    "!d20-1-2",
    "3d6+3 Axt",
    "12,12,14 @ 4 - 1",
    "! 14 14 15 @ 10-1-2 Kraftakt",
    "! 14 14 15 @ 10 -3 +2FP Fertigkeitsspezialisierung",
    "!4 5 15 @ 12 -4",
    "! 14 14 15 @ 17 -2",
    "!force 14 14 15 @ 17 -2",
    "!S5x5KR 12,12,12@2 Wildnisleben",
    "12,12 - 1",
    "! 14 14 15 -1-2 Kraftakt",
    "17-4 Wuchtschlag II",
    "8 -3 -2 -4 Angst Schmerz WuchtschlagII",
    "11-4 Parieren gegen Finte 2",
]

TEST_INPUTS = [
    "5d10",
    "5w10+5",
    "12,12,12@10 -3 Verbergen",
    "12,12-3 + 5 Schwimmen",
    "!12-3 + 5 Breitschwert",
    "note:test_blub->7",
    "note:test_klik->8",
    "notes",
    "delete note test_blub",
    "stats",
    "hz mensch klein",
    "trefferzone wesen riesig",
    "!13 14 15@6 +1",
    "f 13,14,15 @ 12",
    "! S7x1h 13 14 15 @ 8 -1 +1FP Sammeln",
    "Sammelprobe 3 * 30 Min 12 13 14 @ 5",
]

FOLLOW_UPS = [
    "retry",
    "Retry",
    "repeat",
    "Repeat",
    "force",
    "Force",
    "schips rkr",
    "Schips r",
    "schips reroll keep reroll",
    "chips kk",
    "fate rrr",
    "begabung 1",
    "Begabung 2",
    "aptitude 3",
    "unfähig",
    "unfaehig",
    "incompetent",
    "please retry that",
    "I will force it",
]

HIT_ZONE_SIZES = ["klein", "mittel", "groß", "riesig", "small", "medium", "large", "huge", "s", "m", "l", "xl", "Groß"]
HIT_ZONE_CATEGORIES = ["humanoid", "human", "mensch", "non-humanoid", "non-human", "wesen", "kreatur", "Mensch"]
HIT_ZONE_KEYWORDS = ["hz", "hitzone", "tz", "trefferzone"]

NOISE = [
    "",
    " ",
    "hello",
    "SUMMON",
    "help",
    "Help",
    "wiki Wuchtschlag",
    "WIKI ignifaxius",
    "d",
    "w",
    "0d6",
    "3d0",
    "2d6d4",
    "(1+2)*3",
    "4/0",
    "10/4",
    "-d6",
    "d20 - d6",
    "2*d6+1",
    "12 13 14 @",
    "@ 5",
    "12,12,12@",
    "1,2,3,4,5,6",
    "0",
    "0 Test",
    "20,20,20 @ 0",
    "notes",
    "Notizen",
    "delete note nichts",
    "note: leer",
    "stats",
    "STATS",
]


def skill_check(r: random.Random) -> str:
    attributes = [r.randint(1, 20) for _ in range(3)]
    sep = r.choice([",", " ", ", ", ","])
    parts = []
    parts.append(r.choice(["", "!", "! ", "!"]))
    parts.append(r.choice(["", "", "", "force ", "f ", "F "]))
    parts.append(sep.join(str(a) for a in attributes))
    parts.append(r.choice(["@", " @ ", "@ ", " @"]))
    parts.append(str(r.randint(0, 20)))
    for _ in range(r.choice([0, 0, 1, 1, 2, 3])):
        parts.append(r.choice([" ", "", " "]) + r.choice(["+", "-", "-"]) + r.choice(["", " "]) + str(r.randint(0, 6)))
    if r.random() < 0.3:
        parts.append(" " + r.choice(["+", "-"]) + str(r.randint(1, 3)) + "FP")
    if r.random() < 0.6:
        parts.append(
            " " + r.choice(["Kraftakt", "Sinnesschärfe", "Überreden", "Klettern 2", "Gaukeleien (Jonglieren)", "äöü ß"])
        )
    return "".join(parts)


def generic_check(r: random.Random) -> str:
    count = r.choice([1, 1, 2, 2, 3, 4, 5])
    attributes = [r.randint(1, 20) for _ in range(count)]
    text = r.choice(["", "!", "! "]) + r.choice([",", " ", ", "]).join(str(a) for a in attributes)
    for _ in range(r.choice([0, 1, 1, 2])):
        text += r.choice([" ", ""]) + r.choice(["+", "-"]) + r.choice(["", " "]) + str(r.randint(0, 8))
    if r.random() < 0.5:
        text += " " + r.choice(["Ausweichen", "Parade gegen Finte", "Wuchtschlag II", "MU", "Körperbeherrschung"])
    return text


def cumulative_check(r: random.Random) -> str:
    attributes = [r.randint(8, 18) for _ in range(3)]
    text = r.choice(["", "!", "! "]) + r.choice(["", "force ", "f "]) + r.choice(["S", "s", "Sammelprobe", "S "])
    text += (
        str(r.randint(1, 10)) + r.choice(["x", " x ", "*", " "]) + str(r.randint(1, 60)) + r.choice(["KR", " Min", "h", "SR"])
    )
    text += " " + ",".join(str(a) for a in attributes) + r.choice(["@", " @ "]) + str(r.randint(0, 18))
    if r.random() < 0.5:
        text += " -" + str(r.randint(1, 3))
    if r.random() < 0.3:
        text += " +1FP"
    if r.random() < 0.5:
        text += " " + r.choice(["Wildnisleben", "Heilkunde Wunden", "Schlösserknacken"])
    return text


def dice_roll(r: random.Random) -> str:
    text = r.choice(["", "!", "! "])
    terms = []
    for _ in range(r.choice([1, 1, 1, 2, 3])):
        kind = r.random()
        if kind < 0.6:
            terms.append(f"{r.choice(['', str(r.randint(1, 6))])}{r.choice('dwDW')}{r.choice([4, 6, 8, 10, 12, 20, 3, 100])}")
        else:
            terms.append(str(r.randint(0, 10)))
    text += r.choice([" + ", "+", " - ", "-", "*"]).join(terms) if len(terms) > 1 else terms[0]
    if r.random() < 0.4:
        text += r.choice(["+", "-", " +", " - "]) + str(r.randint(1, 5))
    if r.random() < 0.4:
        text += " " + r.choice(["Axt", "Schaden Säbel", "TP", "Initiative"])
    return text


def hit_zone(r: random.Random) -> str:
    words = [r.choice(HIT_ZONE_KEYWORDS), r.choice(HIT_ZONE_SIZES), r.choice(HIT_ZONE_CATEGORIES)]
    if r.random() < 0.2:
        words.append("Angriff")
    r.shuffle(words)
    return " ".join(words)


def note_commands(r: random.Random) -> list[str]:
    key = r.choice(["LeP", "AsP", "Schips_Alrik#123456789", "Münzen", "gold#1", "test_blub", "Ärger"])
    ops = []
    for _ in range(r.randint(1, 4)):
        ops.append(
            r.choice(
                [f"note:{key}->{r.randint(-5, 30)}", f"notiz {key} = {r.randint(0, 40)}", f"Note: {key}->+3", f"note {key}"]
            )
        )
    ops.append(r.choice(["notes", "Notizen", f"delete note {key}", f"delete notiz {key}"]))
    return ops


def build_cases() -> list[list[tuple]]:
    r = random.Random(20261214)
    cases: list[list[tuple]] = []

    for text in README_EXAMPLES + TEST_INPUTS + NOISE:
        cases.append([("Alrik", text)])

    # Each follow-up after each kind of check, with random and with forced dice.
    starters = ["! 14 14 15 @ 10-1-2 Kraftakt", "12,12 - 1", "17-4 Wuchtschlag II", "!S5x5KR 12,12,12@2 Wildnisleben",
                "! 14 14 15 @ 17 -2", "11-4 Parieren gegen Finte 2"]  # fmt: skip
    for starter in starters:
        for follow_up in FOLLOW_UPS:
            cases.append([("Alrik", starter), ("Alrik", follow_up)])

    # Critical successes and botches, forced through the dice, with follow-ups that are not allowed on them.
    for starter, forced in [
        ("! 14 14 15 @ 10 Kraftakt", [1, 1, 12]),
        ("! 14 14 15 @ 10 Kraftakt", [20, 20, 3]),
        ("! 14 14 15 @ 0 Kraftakt", [1, 1, 20]),
        ("! 14 14 15 @ 0 Kraftakt", [20, 20, 1]),
        ("! 8 8 8 @ 3 -5", [1, 1, 1]),
        ("17-4 Wuchtschlag II", [1, 3]),
        ("17-4 Wuchtschlag II", [1, 18]),
        ("17-4 Wuchtschlag II", [20, 18]),
        ("17-4 Wuchtschlag II", [20, 5]),
        ("12,12,12 Probe", [1, 1, 5]),
        ("12,12,12 Probe", [20, 20, 5]),
        ("!S3x1h 12,12,12@2", [1, 1, 5]),
        ("!S3x1h 12,12,12@2", [20, 20, 5]),
    ]:
        for follow_up in ["schips rrr", "begabung 1", "unfähig", "retry"]:
            cases.append([("Alrik", starter, forced), ("Alrik", follow_up)])

    # Schips run out after three uses; the note can also be set by hand.
    cases.append([("Alrik", "12,12,12@5")] + [("Alrik", "schips rrr")] * 4)
    cases.append([("Alrik", "note:schips_Alrik#123456789->1"), ("Alrik", "12,12,12@5"), ("Alrik", "schips rrr"),
                  ("Alrik", "schips rrr"), ("Alrik", "notes")])  # fmt: skip
    # Two authors keep separate last checks.
    cases.append([("Alrik", "12,12,12@5"), ("Ælfrida", "13 13 13 @ 7"), ("Alrik", "retry"), ("Ælfrida", "repeat")])
    # Follow-ups without a previous check.
    for follow_up in FOLLOW_UPS[:8]:
        cases.append([("Ælfrida", follow_up)])
    # BEGONE stops the bot in the channel until the next SUMMON.
    cases.append([("Alrik", "1d6"), ("Alrik", "BEGONE"), ("Alrik", "1d6"), ("Alrik", "SUMMON"), ("Alrik", "1d6")])
    # Statistics after a few rolls.
    cases.append(
        [("Alrik", "3d6"), ("Alrik", "12,12,12@5"), ("Alrik", "hz mensch mittel"), ("Ælfrida", "2w20"), ("Alrik", "stats")]
    )

    generators = [skill_check] * 4 + [generic_check] * 3 + [dice_roll] * 3 + [cumulative_check, hit_zone]
    for _ in range(650):
        cases.append([("Alrik", r.choice(generators)(r))])
    for _ in range(150):
        cases.append([("Alrik", r.choice([skill_check, generic_check])(r)), ("Alrik", r.choice(FOLLOW_UPS))])
    for _ in range(40):
        cases.append([("Alrik", m) for m in note_commands(r)])
    for _ in range(30):
        sequence = [("Alrik", skill_check(r))]
        for _ in range(r.randint(2, 5)):
            sequence.append(("Alrik", r.choice(FOLLOW_UPS)))
        cases.append(sequence)
    return cases


# Each boundary of note.date_to_str, and values past a day, where it reads only the seconds part of the timedelta.
DATE_DELTAS = [0, 1, 119, 120, 121, 3599, 3600, 3601, 7200, 86399, 86400, 97200, 172799, 172800, 1209599, 1209600,
               6047999, 6048000, 25919999, 25920000, 10**8]  # fmt: skip


async def main() -> None:
    cases = build_cases()
    patch("bot.note.utcnow", return_value=NOW).start()
    results = [await run_case(i, messages) for i, messages in enumerate(cases)]
    payload = {
        "description": "Recorded by test/fixtures/record.py from the Python bot; do not edit by hand.",
        "now": NOW.isoformat(),
        "channel": "4711",
        "server": "123456789",
        "authors": {name: {"mention": a.mention, "str": str(a)} for name, a in AUTHORS.items()},
        "cases": results,
        "dateToStr": [
            {"seconds": seconds, "text": note.date_to_str(NOW - timedelta(seconds=seconds))} for seconds in DATE_DELTAS
        ],
    }
    OUTPUT.write_text(json.dumps(payload, ensure_ascii=False, indent=1) + "\n")
    errors = sum(1 for c in results for m in c["messages"] if "error" in m)
    print(
        f"{len(results)} cases, {sum(len(c['messages']) for c in results)} messages, {errors} errors -> {OUTPUT}",
        file=sys.stderr,
    )


if __name__ == "__main__":
    asyncio.run(main())
