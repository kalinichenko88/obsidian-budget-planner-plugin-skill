import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import type { CommandContext } from '../models/command-context.ts';
import type { ParsedBudget } from '../models/parsed-budget.ts';
import type { Summary } from '../models/summary.ts';
import { monthNotePath } from '../months/month-note-path.ts';
import { toBudget } from '../carry-over/to-budget.ts';
import { convertAmount } from '../currency/convert-amount.ts';
import { readProperty } from '../front-matter/read-property.ts';
import { setProperty } from '../front-matter/set-property.ts';
import { findMainBlock } from '../months/find-main-block.ts';
import { formatBudget } from '../plugin/format-budget.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { budgetTotals } from '../totals/budget-totals.ts';
import { buildPlan } from './plan.ts';
import { runSummary } from './summary.ts';

export type WriteInput = {
  month: string;
  expect: string;
  income: number;
  incomeCurrency: string;
  drop: string[];
  add: string[];
  replace: boolean;
};

export async function runWrite(context: CommandContext, input: WriteInput): Promise<Summary> {
  const { month, expect, income, incomeCurrency, drop, add, replace } = input;

  if (!Number.isFinite(income) || income < 0) {
    throw new Error(`income must be a number, not below 0: ${income}`);
  }

  // Step 1: the same plan as the person saw, from the saved rates only.
  // One read of the note serves the digest, the --replace check and the edit.
  const notePath = monthNotePath(context.root, context.settings, month);
  const text = existsSync(notePath) ? readFileSync(notePath, 'utf8') : null;
  const plan = await buildPlan(context, month, { cacheOnly: true, targetText: text });

  if (plan.digest !== expect) {
    throw new Error('the notes or the rates changed after the plan: run plan again');
  }

  // Step 2: the target note.
  const { path } = plan.target;

  if (text === null) {
    throw new Error(`create the note of ${month} from your template first`);
  }

  const block = findMainBlock(text);

  if (block === null) {
    throw new Error(`add an empty budget block to ${path}`);
  }

  if (plan.target.hasRows && !replace) {
    throw new Error(`the budget of ${month} has rows: ask the person, then pass --replace`);
  }

  // Step 3: the ids.
  const rowIds = new Set(
    plan.rows.map((row) => {
      return row.id;
    }),
  );
  const missingIds = new Set(
    plan.missingRows.map((row) => {
      return row.id;
    }),
  );

  for (const id of drop) {
    if (!rowIds.has(id)) {
      throw new Error(`--drop: no row has the id ${id}`);
    }
  }

  for (const id of add) {
    if (!missingIds.has(id)) {
      throw new Error(`--add: no missing row has the id ${id}`);
    }
  }

  // Step 4: the new block.
  const budget = toBudget(
    plan.categories,
    plan.rows.filter((row) => {
      return !drop.includes(row.id);
    }),
    plan.missingRows.filter((row) => {
      return add.includes(row.id);
    }),
  );
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const formatted = formatBudget(budget).replace(/\n/g, eol);
  let next = text.slice(0, block.start) + formatted + text.slice(block.end);

  // Step 5: the income properties.
  const { settings } = context;
  const baseIncome = convertAmount(income, incomeCurrency, plan.rates);
  const property = settings.income.property;
  const written: Record<string, number> = { [property]: baseIncome };

  next = setProperty(next, property, baseIncome);

  if (incomeCurrency !== settings.baseCurrency) {
    const name = `${property}_${incomeCurrency.toLowerCase()}`;

    written[name] = income;
    next = setProperty(next, name, income);
  }

  // Step 6: the self-check.
  selfCheck(next, budget, written);

  // Step 7.
  writeFileSync(path, next);

  return runSummary(context, month);
}

function selfCheck(text: string, budget: ParsedBudget, written: Record<string, number>): void {
  const block = findMainBlock(text);
  const parsed = block === null ? null : parseBudget(block.code);

  if (parsed === null || !sameBudget(parsed, budget)) {
    throw new Error('self-check failed: nothing written');
  }

  for (const [name, value] of Object.entries(written)) {
    if (readProperty(text, name) !== String(value)) {
      throw new Error('self-check failed: nothing written');
    }
  }
}

function sameBudget(a: ParsedBudget, b: ParsedBudget): boolean {
  const left = [...a.categories];
  const right = [...b.categories];

  if (left.length !== right.length) {
    return false;
  }

  const sameRows = left.every(([leftId, leftName], index) => {
    const [rightId, rightName] = right[index] ?? ['', ''];
    const leftRows = a.rows.get(leftId) ?? [];
    const rightRows = b.rows.get(rightId) ?? [];

    return (
      leftName === rightName &&
      leftRows.length === rightRows.length &&
      leftRows.every((row, i) => {
        const other = rightRows[i];

        return (
          other !== undefined &&
          row.name === other.name &&
          row.amount === other.amount &&
          row.comment === other.comment &&
          row.checked === other.checked
        );
      })
    );
  });

  return sameRows && JSON.stringify(budgetTotals(a)) === JSON.stringify(budgetTotals(b));
}
