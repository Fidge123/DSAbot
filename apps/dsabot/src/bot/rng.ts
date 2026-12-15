import { randomInt } from "node:crypto";
import { EmptyRangeError, type Rng } from "@dsabot/rules";

export const cryptoRng: Rng = {
  int(min, max) {
    if (min > max) throw new EmptyRangeError(`empty range for randint(${min}, ${max})`);
    return randomInt(min, max + 1);
  },
};
