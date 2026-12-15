/** A text that is no valid calculation: its result is no usable number, or it needs too many dice. */
export class CalcError extends Error {
  override name = "CalcError";
}

export class ParseError extends CalcError {
  override name = "ParseError";
}

/** A die with fewer than one side. */
export class EmptyRangeError extends CalcError {
  override name = "EmptyRangeError";
}
