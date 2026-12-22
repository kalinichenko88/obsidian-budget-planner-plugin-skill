import type { ParsedBudget, ParsedRow } from '../models/parsed-budget.ts';
import { splitRowCells } from './split-row-cells.ts';

export const NO_CATEGORY_ID = 'no-category-id';
export const NO_CATEGORY_NAME = 'no-category-name';

export function parseBudget(code: string): ParsedBudget {
  const categories: ParsedBudget['categories'] = new Map();
  const rows: ParsedBudget['rows'] = new Map();
  let categoryCount = 0;
  let rowCount = 0;
  let categoryId = NO_CATEGORY_ID;

  for (const line of code.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }

    if (isCategoryRow(line)) {
      categoryCount += 1;
      categoryId = `c${categoryCount}`;
      categories.set(categoryId, line.replace(/:$/, ''));
      continue;
    }

    if (!line.includes('|')) {
      continue;
    }

    const cells = splitRowCells(line);

    rowCount += 1;

    const row: ParsedRow = {
      id: `r${rowCount}`,
      checked: getCheckboxState(cells.checkbox),
      name: cells.name,
      amount: parseAmount(cells.amount),
      rawAmount: cells.amount,
      comment: cells.comment,
    };

    const categoryRows = rows.get(categoryId) || [];
    categoryRows.push(row);

    rows.set(categoryId, categoryRows);
  }

  if (rows.size > 0 && categories.size === 0) {
    categories.set(NO_CATEGORY_ID, NO_CATEGORY_NAME);
  }

  return { categories, rows };
}

function isCategoryRow(line: string): boolean {
  return line.endsWith(':') && !line.startsWith('\t');
}

function getCheckboxState(cell: string): boolean {
  return cell === '[x]' || cell === '[X]';
}

function parseAmount(value: string): number {
  if (!value || value.trim() === '') {
    return 0;
  }

  const sanitized = value.replaceAll(/[^\d.-]/g, '');
  const amount = parseFloat(sanitized);

  return isNaN(amount) ? 0 : amount;
}
