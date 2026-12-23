import type { Rates } from '../models/rates.ts';
import { rateOf } from './rate-of.ts';

export function convertAmount(amount: number, code: string, rates: Rates): number {
  return Math.round(amount * rateOf(code, rates));
}
