/** The source of every die; production draws from a cryptographic generator, tests replay recorded dice. */
export interface Rng {
  /** A uniformly distributed integer in [min, max], like Python's random.randint. */
  int(min: number, max: number): number;
}

/** randint with min > max, which Python's random.randint refuses with a ValueError. */
export class EmptyRangeError extends Error {}
