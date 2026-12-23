import type { IncomeSummary } from './income-summary.ts';
import type { Totals } from './totals.ts';

export type Summary = IncomeSummary & { month: string; path: string; totals: Totals; warnings: string[] };
