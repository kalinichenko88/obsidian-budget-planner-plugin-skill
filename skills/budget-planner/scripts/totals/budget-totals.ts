import type { ParsedBudget } from '../models/parsed-budget.ts';
import type { Totals } from '../models/totals.ts';
import { formatMoney } from '../plugin/format-money.ts';

export function budgetTotals(budget: ParsedBudget): Totals {
  const categories = [...budget.categories].map(([id, name]) => {
    const total = sum(budget.rows.get(id) ?? []);

    return { name, total, display: formatMoney(total) };
  });
  const total = sum([...budget.rows.values()].flat());

  return { categories, total, display: formatMoney(total) };
}

function sum(rows: { amount: number }[]): number {
  return rows.reduce((acc, row) => {
    return acc + row.amount;
  }, 0);
}
