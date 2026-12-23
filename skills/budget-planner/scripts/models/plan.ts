import type { CurrencyAmount } from './currency-amount.ts';
import type { MissingRow } from './missing-row.ts';
import type { PlanCategory } from './plan-category.ts';
import type { PlanNote } from './plan-note.ts';
import type { PlanRow } from './plan-row.ts';
import type { Rates } from './rates.ts';
import type { Totals } from './totals.ts';

export type Plan = {
  target: { month: string; path: string; exists: boolean; hasRows: boolean };
  source: { month: string; path: string; income: number | null; incomeOriginal: CurrencyAmount | null };
  earlierMonths: string[];
  categories: PlanCategory[];
  rows: PlanRow[];
  newRowIds: string[];
  missingRows: MissingRow[];
  warnings: string[];
  rates: Rates;
  totals: Totals;
  notes: { goals: PlanNote[]; debts: PlanNote[] };
  digest: string;
};
