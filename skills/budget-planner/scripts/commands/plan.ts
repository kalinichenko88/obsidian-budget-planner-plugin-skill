import { existsSync } from 'node:fs';
import { join } from 'node:path';

import type { CommandContext } from '../models/command-context.ts';
import type { CurrencyAmount } from '../models/currency-amount.ts';
import type { MonthNoteFile } from '../models/month-note-file.ts';
import type { Plan } from '../models/plan.ts';
import type { PlanNote } from '../models/plan-note.ts';
import { carryOver } from '../carry-over/carry-over.ts';
import { checkBlockShape } from '../carry-over/check-block-shape.ts';
import { toBudget } from '../carry-over/to-budget.ts';
import { getRates } from '../currency/get-rates.ts';
import { findHistory } from '../months/find-history.ts';
import { readMonthNote } from '../months/read-month-note.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { budgetTotals } from '../totals/budget-totals.ts';
import { pluginVersionWarning } from '../vault/plugin-version-warning.ts';
import { planDigest } from './plan-digest.ts';
import { readNumberProperty } from './read-number-property.ts';

export async function buildPlan(context: CommandContext, month: string, options: { cacheOnly?: boolean; targetNote?: MonthNoteFile } = {}): Promise<Plan> {
  const { root, settings } = context;
  const { source, earlier } = findHistory(root, settings, month);

  checkBlockShape(source);

  // A caller that also edits the note passes the note it read, so both use one read.
  const targetNote = options.targetNote ?? readMonthNote(root, settings, month);
  const exists = targetNote.text !== null;
  const hasRows =
    targetNote.block !== null &&
    [...parseBudget(targetNote.block.code).rows.values()].some((list) => {
      return list.length > 0;
    });
  const { rates, warnings: rateWarnings } = await getRates({ ...context, cacheOnly: options.cacheOnly });
  const result = carryOver({ source, earlier, settings, rates });
  const versionWarning = pluginVersionWarning(root);
  const warnings = [...(versionWarning === null ? [] : [versionWarning]), ...rateWarnings, ...result.warnings];

  return {
    target: { month, path: targetNote.path, exists, hasRows },
    source: {
      month: source.month,
      path: source.path,
      income: readNumberProperty(source.text, settings.income.property).value,
      incomeOriginal: incomeOriginal(context, source.text),
    },
    earlierMonths: earlier.map((note) => {
      return note.month;
    }),
    categories: result.categories,
    rows: result.rows,
    newRowIds: result.newRowIds,
    missingRows: result.missingRows,
    warnings,
    rates,
    totals: budgetTotals(toBudget(result.categories, result.rows)),
    notes: { goals: noteList(root, settings.notes.goals), debts: noteList(root, settings.notes.debts) },
    digest: planDigest({
      sourceBlock: source.block.code,
      earlierBlocks: earlier.map((note) => {
        return { month: note.month, code: note.block.code };
      }),
      targetText: targetNote.text,
      rates,
      settings,
    }),
  };
}

function incomeOriginal(context: CommandContext, text: string): CurrencyAmount | null {
  const { settings } = context;

  for (const code of Object.keys(settings.currencies)) {
    if (code === settings.baseCurrency) {
      continue;
    }

    const { value } = readNumberProperty(text, `${settings.income.property}_${code.toLowerCase()}`);

    if (value !== null) {
      return { amount: value, code };
    }
  }

  return null;
}

function noteList(root: string, paths: string[]): PlanNote[] {
  return paths.map((path) => {
    return { path, exists: existsSync(join(root, path)) };
  });
}
