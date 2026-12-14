export interface Rng {
  int(min: number, max: number): number;
}

export class EmptyRangeError extends Error {}
