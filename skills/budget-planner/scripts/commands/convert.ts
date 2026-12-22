import type { CommandContext } from '../models/command-context.ts';
import { convertAmount } from '../currency/convert-amount.ts';
import { getRates } from '../currency/get-rates.ts';

export type ConvertResult = { amount: number; code: string; base: string; result: number; rate: number; date: string };

export async function runConvert(context: CommandContext, amount: number, code: string): Promise<ConvertResult> {
  const { root, settings, today, fetchJson } = context;

  if (!Number.isFinite(amount)) {
    throw new Error(`amount: must be a number, got ${amount}`);
  }

  const { rates } = await getRates({ root, settings, today, fetchJson });
  const result = convertAmount(amount, code, rates);
  const rate = code === rates.base ? 1 : rates.perUnit[code];

  if (rate === undefined) {
    throw new Error(`no rate for ${code}`);
  }

  return { amount, code, base: settings.baseCurrency, result, rate, date: rates.date };
}
