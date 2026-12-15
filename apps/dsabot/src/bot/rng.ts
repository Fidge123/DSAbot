import { randomBytes, randomInt } from "node:crypto";
import { EmptyRangeError, type Rng } from "@dsabot/rules";

const RANDOM_INT_RANGE = 2 ** 48 - 1;
const TWO_64 = 2n ** 64n;

function wideInt(min: number, max: number): number {
  const range = BigInt(max) - BigInt(min) + 1n;
  const limit = TWO_64 - (TWO_64 % range);
  for (;;) {
    const value = randomBytes(8).readBigUInt64BE();
    if (value < limit) return Number(BigInt(min) + (value % range));
  }
}

export const cryptoRng: Rng = {
  int(min, max) {
    if (min > max) throw new EmptyRangeError(`empty range for randint(${min}, ${max})`);
    return max - min < RANDOM_INT_RANGE ? randomInt(min, max + 1) : wideInt(min, max);
  },
};
