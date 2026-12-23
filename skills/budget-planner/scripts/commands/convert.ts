import type { CommandContext } from '../models/command-context.ts';
import { convertAmount } from '../currency/convert-amount.ts';
import { getRates } from '../currency/get-rates.ts';
import { rateOf } from '../currency/rate-of.ts';

export async function runConvert(context: CommandContext, amount: number, code: string): Promise<ConvertResult> {
  if (!Number.isFinite(amount)) {
    throw new Error(`amount: must be a number, got ${amount}`);
  }

  const { rates, warnings } = await getRates(context);
  const result = convertAmount(amount, code, rates);
  const rate = rateOf(code, rates);

  return { amount, code, base: context.settings.baseCurrency, result, rate, date: rates.date, warnings };
}

export type ConvertResult = {
  amount: number;
  code: string;
  base: string;
  result: number;
  rate: number;
  date: string;
  warnings: string[];
};
