import type { IncomeSummary } from '../models/income-summary.ts';
import type { Totals } from '../models/totals.ts';

export function incomeSummary(totals: Totals, income: number | null): IncomeSummary {
  if (income === null || income === 0) {
    return { income, left: null, shares: null };
  }

  const shares = totals.categories.map((category) => {
    return { name: category.name, percent: Math.round((category.total / income) * 100) };
  });

  return { income, left: income - totals.total, shares };
}
