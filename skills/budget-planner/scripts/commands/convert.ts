import type { CommandContext } from '../models/command-context.ts';
import { convertAmount } from '../currency/convert-amount.ts';
import { getRates } from '../currency/get-rates.ts';

export type ConvertResult = { amount: number; code: string; base: string; result: number; rate: number; date: string };

export async function runConvert(context: CommandContext, amount: number, code: string): Promise<ConvertResult> {
  if (!Number.isFinite(amount)) {
    throw new Error(`amount: must be a number, got ${amount}`);
  }

  const { rates } = await getRates(context);
  const result = convertAmount(amount, code, rates);
  const rate = code === rates.base ? 1 : rates.perUnit[code];

  return { amount, code, base: context.settings.baseCurrency, result, rate, date: rates.date };
}
