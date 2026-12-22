import type { MissingRow } from './missing-row.ts';
import type { PlanCategory } from './plan-category.ts';
import type { PlanRow } from './plan-row.ts';
import type { Rates } from './rates.ts';
import type { Totals } from './totals.ts';

export type Plan = {
  target: { month: string; path: string; exists: boolean; hasRows: boolean };
  source: { month: string; path: string; income: number | null; incomeOriginal: { amount: number; code: string } | null };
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

export type PlanNote = { path: string; exists: boolean };
