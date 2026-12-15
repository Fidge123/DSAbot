/** A calculation that cannot be done; the message is the reply. */
export class CalcError extends Error {
  override name = "CalcError";
}

/** A text that is no calculation, which gets no reply. */
export class ParseError extends CalcError {
  override name = "ParseError";
}

/** A die with fewer than one side. */
export class EmptyRangeError extends Error {
  override name = "EmptyRangeError";
}
