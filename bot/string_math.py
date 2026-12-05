import operator
import random
from typing import Any, ClassVar

from pyparsing import (
    OpAssoc,
    ParserElement,
    infix_notation,
    one_of,
)
from pyparsing import (
    pyparsing_common as ppc,
)

ParserElement.enable_packrat()


def dice_roll(amount: int, sides: int, rolls: list[Any]) -> tuple[int, list[Any]]:
    aggregate = 0
    results = []
    for _ in range(int(amount)):
        roll = random.randint(1, int(sides))
        results.append(roll)
        aggregate += roll

    rolls.append((int(sides), results))

    return (aggregate, rolls)


class EvalBase:
    def __init__(self, tokens):
        self.value = tokens[0]


class EvalConstant(EvalBase):
    def eval(self, rolls):
        return float(self.value), rolls


class EvalSignOp:
    def __init__(self, tokens):
        self.sign, self.value = tokens[0]

    def eval(self, rolls) -> tuple[float, list[Any]]:
        mult = {"+": 1, "-": -1}[self.sign]
        res, rolls = self.value.eval(rolls)
        return (mult * res, rolls)


class EvalDieOp:
    def __init__(self, tokens):
        self.sign, self.value = tokens[0]

    def eval(self, rolls) -> tuple[int, list[Any]]:
        sides, rolls = self.value.eval(rolls)
        return dice_roll(1, sides, rolls)


class EvalDiceOp(EvalBase):
    def eval(self, rolls) -> tuple[int, list[Any]]:
        amount, rolls = self.value[0].eval(rolls)

        it = iter(self.value[1:])
        for op, val in zip(it, it):
            sides, rolls = val.eval(rolls)
            res, rolls = dice_roll(amount, sides, rolls)
        return (res, rolls)


class EvalInfixOp(EvalBase):
    opn: ClassVar[dict[str, Any]] = {
        "+": operator.add,
        "-": operator.sub,
        "*": operator.mul,
        "/": operator.truediv,
    }

    def eval(self, rolls) -> tuple[float, list[Any]]:
        res, rolls = self.value[0].eval(rolls)

        it = iter(self.value[1:])
        for op, val in zip(it, it):
            res2, rolls = val.eval(rolls)
            res = self.opn[op](res, res2)
        return res, rolls


grammar = infix_notation(
    ppc.integer.set_parse_action(EvalConstant),
    [
        (one_of("d w D W"), 1, OpAssoc.RIGHT, EvalDieOp),
        (one_of("+ -"), 1, OpAssoc.RIGHT, EvalSignOp),
        (one_of("d w D W"), 2, OpAssoc.LEFT, EvalDiceOp),
        (one_of("* /"), 2, OpAssoc.LEFT, EvalInfixOp),
        (one_of("+ -"), 2, OpAssoc.LEFT, EvalInfixOp),
    ],
)


def calc(math_string: str) -> tuple[float, list[Any]]:
    return grammar.parse_string(math_string)[0].eval([])
