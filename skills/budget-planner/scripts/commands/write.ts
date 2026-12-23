import { realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';

import type { CommandContext } from '../models/command-context.ts';
import type { ParsedBudget } from '../models/parsed-budget.ts';
import type { Summary } from '../models/summary.ts';
import type { WriteInput } from '../models/write-input.ts';
import { toBudget } from '../carry-over/to-budget.ts';
import { convertAmount } from '../currency/convert-amount.ts';
import { readProperty } from '../front-matter/read-property.ts';
import { setProperty } from '../front-matter/set-property.ts';
import { findMainBlock } from '../months/find-main-block.ts';
import { readMonthNote } from '../months/read-month-note.ts';
import { formatBudget } from '../plugin/format-budget.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { buildPlan } from './plan.ts';
import { runSummary } from './summary.ts';

export async function runWrite(context: CommandContext, input: WriteInput): Promise<Summary> {
  const { month, expect, income, incomeCurrency, drop, add, replace } = input;

  if (!Number.isFinite(income) || income < 0) {
    throw new Error(`income must be a number, not below 0: ${income}`);
  }

  // Step 1: the same plan as the person saw, from the saved rates only.
  // One read of the note serves the digest, the --replace check and the edit.
  const note = readMonthNote(context.root, context.settings, month);
  const { path: notePath, text, block } = note;
  const plan = await buildPlan(context, month, { cacheOnly: true, targetNote: note });

  if (plan.digest !== expect) {
    throw new Error('the notes or the rates changed after the plan: run plan again');
  }

  if (text === null) {
    throw new Error(`create the note of ${month} from your template first`);
  }

  if (block === null) {
    throw new Error(`add an empty budget block to ${notePath}`);
  }

  if (plan.target.hasRows && !replace) {
    throw new Error(`the budget of ${month} has rows: ask the person, then pass --replace`);
  }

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

  selfCheck(next, budget, written);

  writeAtomic(notePath, next);

  return runSummary(context, month);
}

// A failed write leaves the note as it was: the new text goes to a file beside it, and a rename replaces the note.
function writeAtomic(path: string, text: string): void {
  // The real path keeps a linked note a link.
  const target = realpathSync(path);
  const temporary = `${target}.tmp`;

  try {
    writeFileSync(temporary, text);
    renameSync(temporary, target);
  } catch (error) {
    rmSync(temporary, { force: true });
    throw error;
  }
}

function selfCheck(text: string, budget: ParsedBudget, written: Record<string, number>): void {
  const block = findMainBlock(text);
  const parsed = block === null ? null : parseBudget(block.code);

  if (parsed === null || shape(parsed) !== shape(budget)) {
    throw new Error('self-check failed: nothing written');
  }

  for (const [name, value] of Object.entries(written)) {
    if (readProperty(text, name) !== String(value)) {
      throw new Error('self-check failed: nothing written');
    }
  }
}

function shape(budget: ParsedBudget): string {
  const categories = [...budget.categories].map(([id, name]) => {
    const rows = (budget.rows.get(id) ?? []).map((row) => {
      return [row.name, row.amount, row.comment, row.checked];
    });

    return [name, rows];
  });

  return JSON.stringify(categories);
}
