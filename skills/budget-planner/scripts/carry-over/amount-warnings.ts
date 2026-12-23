import type { ParsedBudget } from '../models/parsed-budget.ts';

export function amountWarnings(budget: ParsedBudget, month = ''): string[] {
  const where = month ? ` in the note of ${month}` : '';
  const warnings: string[] = [];

  for (const list of budget.rows.values()) {
    for (const row of list) {
      if (/\d[, ]\d/.test(row.rawAmount.trim())) {
        warnings.push(
          `Row "${row.name}"${where} has the amount "${row.rawAmount.trim()}". The plugin reads it as ${row.amount}.`,
        );
      }
    }
  }

  return warnings;
}
