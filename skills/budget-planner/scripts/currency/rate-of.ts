import type { Rates } from '../models/rates.ts';

export function rateOf(code: string, rates: Rates): number {
  const rate = code === rates.base ? 1 : rates.perUnit[code];

  if (rate === undefined) {
    throw new Error(`no rate for ${code}`);
  }

  return rate;
}
