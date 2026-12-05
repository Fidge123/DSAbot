class Attributes(list):
    def __str__(self) -> str:
        return "".join(f"{attr:>4}" for attr in self)
