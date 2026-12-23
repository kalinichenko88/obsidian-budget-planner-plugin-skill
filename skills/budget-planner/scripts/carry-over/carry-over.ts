import type { MissingRow } from '../models/missing-row.ts';
import type { MonthNote } from '../models/month-note.ts';
import type { ParsedRow } from '../models/parsed-budget.ts';
import type { PlanCategory } from '../models/plan-category.ts';
import type { PlanRow } from '../models/plan-row.ts';
import type { Rates } from '../models/rates.ts';
import type { Settings } from '../models/settings.ts';
import { convertAmount } from '../currency/convert-amount.ts';
import { rateOf } from '../currency/rate-of.ts';
import { readCommentAmount } from '../currency/read-comment-amount.ts';
import { amountWarnings } from './amount-warnings.ts';
import { rowKey } from './row-key.ts';

export function carryOver(input: CarryOverInput): CarryOverResult {
  const { source, earlier, settings, rates } = input;
  const warnings = amountWarnings(source.budget, source.month);
  const categories = [...source.budget.categories].map(([id, name]) => {
    return { id, name };
  });
  const rows: PlanRow[] = [];

  for (const category of categories) {
    for (const row of source.budget.rows.get(category.id) ?? []) {
      rows.push(planRow(row, category, source.month, settings, rates, warnings));
    }
  }

  if (earlier.length === 0) {
    warnings.push('history too short: there is no earlier month, so no row is flagged as new or missing.');

    return { categories, rows, newRowIds: [], missingRows: [], warnings };
  }

  const earlierKeys = earlier.map((note) => {
    return new Set(
      rowsOf(note).map(({ row }) => {
        return rowKey(row.name);
      }),
    );
  });
  const sourceKeys = new Set(
    rows.map((row) => {
      return rowKey(row.name);
    }),
  );
  const newRowIds = rows
    .filter((row) => {
      return !earlierKeys.some((keys) => {
        return keys.has(rowKey(row.name));
      });
    })
    .map((row) => {
      return row.id;
    });
  const missingRows: MissingRow[] = [];
  const seen = new Set<string>();

  earlier.forEach((note) => {
    for (const { row, category } of rowsOf(note)) {
      const key = rowKey(row.name);
      const months = earlierKeys.filter((keys) => {
        return keys.has(key);
      }).length;

      if (sourceKeys.has(key) || seen.has(key) || months < 2) {
        continue;
      }

      seen.add(key);

      const target = categories.find((candidate) => {
        return normalize(candidate.name) === normalize(category);
      });
      const planned = planRow(row, { id: target?.id ?? `new:${category}`, name: category }, note.month, settings, rates, warnings);

      missingRows.push({ ...planned, id: `m${missingRows.length + 1}`, lastMonth: note.month });
    }
  });

  return { categories, rows, newRowIds, missingRows, warnings };
}

export type CarryOverInput = { source: MonthNote; earlier: MonthNote[]; settings: Settings; rates: Rates };

export type CarryOverResult = {
  categories: PlanCategory[];
  rows: PlanRow[];
  newRowIds: string[];
  missingRows: MissingRow[];
  warnings: string[];
};

function normalize(name: string): string {
  return name.trim().toLowerCase();
}

function rowsOf(note: MonthNote): { row: ParsedRow; category: string }[] {
  return [...note.budget.categories].flatMap(([id, category]) => {
    return (note.budget.rows.get(id) ?? []).map((row) => {
      return { row, category };
    });
  });
}

function planRow(
  row: ParsedRow,
  category: PlanCategory,
  month: string,
  settings: Settings,
  rates: Rates,
  warnings: string[],
): PlanRow {
  const base = {
    id: row.id,
    categoryId: category.id,
    category: category.name,
    name: row.name,
    comment: row.comment,
  };
  const found = readCommentAmount(row.comment, settings.currencies);

  if (found.kind === 'amount') {
    const rate = rateOf(found.code, rates);

    return {
      ...base,
      amount: convertAmount(found.amount, found.code, rates),
      converted: { from: found.amount, code: found.code, rate },
    };
  }

  if (found.kind === 'ambiguous') {
    warnings.push(
      `Row "${row.name}" in the note of ${month} has the comment "${row.comment}". Its amount can be read in two ways, so the row is not converted and keeps ${row.amount}.`,
    );
  }

  return { ...base, amount: row.amount, converted: null };
}
