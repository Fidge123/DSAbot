export class CalcError extends Error {
  override name = "CalcError";
}

export class ParseError extends CalcError {
  override name = "ParseError";
}

export class TooManyDiceError extends CalcError {
  override name = "TooManyDiceError";
}

/** A die with fewer than one side. */
export class EmptyRangeError extends CalcError {
  override name = "EmptyRangeError";
}
