import random
from collections.abc import Iterator


class CheckRolls:
    def __init__(self, num: int):
        self.rolls = [random.randint(1, 20) for _ in range(num)]
        if num == 1 and (self.critical_success or self.botch):
            self.confirmation_roll = random.randint(1, 20)

    def reroll(self, i: int, keep_better: bool = False) -> int:
        new_roll = random.randint(1, 20)
        if not keep_better or new_roll < self.rolls[i]:
            self.rolls[i] = new_roll
        return new_roll

    @property
    def critical_success(self) -> bool:
        check = len(self) == 3 and self.rolls.count(1) >= 2
        roll = len(self) == 1 and self.rolls[0] == 1
        return check or roll

    @property
    def botch(self) -> bool:
        check = len(self) == 3 and self.rolls.count(20) >= 2
        roll = len(self) == 1 and self.rolls[0] == 20
        return check or roll

    def __len__(self) -> int:
        return len(self.rolls)

    def __getitem__(self, key: int) -> int:
        return self.rolls[key]

    def __iter__(self) -> Iterator[int]:
        return iter(self.rolls)

    def __str__(self) -> str:
        if hasattr(self, "confirmation_roll"):
            return f"{self.rolls[0]:>4} --> {self.confirmation_roll}"
        else:
            return "".join(f"{roll:>4}" for roll in self.rolls)

    def __format__(self, spec: str) -> str:
        if spec in ["", "s"]:
            return str(self)
        else:
            raise TypeError
