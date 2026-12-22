import { existsSync, readFileSync } from 'node:fs';

import type { CommandContext } from '../models/command-context.ts';
import type { Summary } from '../models/summary.ts';
import { amountWarnings } from '../carry-over/amount-warnings.ts';
import { findMainBlock } from '../months/find-main-block.ts';
import { monthNotePath } from '../months/month-note-path.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { budgetTotals } from '../totals/budget-totals.ts';
import { incomeSummary } from '../totals/income-summary.ts';
import { readNumberProperty } from './read-number-property.ts';

export function runSummary(context: CommandContext, month: string): Summary {
  const { root, settings } = context;
  const path = monthNotePath(root, settings, month);
  const text = existsSync(path) ? readFileSync(path, 'utf8') : null;
  const block = text === null ? null : findMainBlock(text);

  if (text === null || block === null) {
    throw new Error(`${path}: the note has no budget block`);
  }

  const budget = parseBudget(block.code);
  const totals = budgetTotals(budget);
  const { value, raw } = readNumberProperty(text, settings.income.property);
  const warnings = amountWarnings(budget);

  if (raw !== null && value === null) {
    warnings.unshift(`The property "${settings.income.property}" holds "${raw}", which is not a number.`);
  }

  return { month, path, totals, ...incomeSummary(totals, value), warnings };
}
