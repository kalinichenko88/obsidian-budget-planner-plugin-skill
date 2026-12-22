import type { Rates } from '../models/rates.ts';

export function convertAmount(amount: number, code: string, rates: Rates): number {
  if (code === rates.base) {
    return Math.round(amount);
  }

  const perUnit = rates.perUnit[code];

  if (perUnit === undefined) {
    throw new Error(`no rate for ${code}`);
  }

  return Math.round(amount * perUnit);
}
