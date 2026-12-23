import type { MissingRow } from '../models/missing-row.ts';
import type { ParsedBudget } from '../models/parsed-budget.ts';
import type { PlanCategory } from '../models/plan-category.ts';
import type { PlanRow } from '../models/plan-row.ts';

export function toBudget(categories: PlanCategory[], rows: PlanRow[], added: MissingRow[] = []): ParsedBudget {
  const budget: ParsedBudget = { categories: new Map(), rows: new Map() };

  for (const category of categories) {
    budget.categories.set(category.id, category.name);
  }

  for (const row of [...rows, ...added]) {
    if (!budget.categories.has(row.categoryId)) {
      budget.categories.set(row.categoryId, row.category);
    }

    const list = budget.rows.get(row.categoryId) ?? [];

    list.push({
      id: row.id,
      checked: false,
      name: row.name,
      amount: row.amount,
      rawAmount: String(row.amount),
      comment: row.comment,
    });
    budget.rows.set(row.categoryId, list);
  }

  return budget;
}
