import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { CommandContext } from '../models/command-context.ts';
import type { Plan, PlanNote } from '../models/plan.ts';
import { carryOver } from '../carry-over/carry-over.ts';
import { checkBlockShape } from '../carry-over/check-block-shape.ts';
import { toBudget } from '../carry-over/to-budget.ts';
import { getRates } from '../currency/get-rates.ts';
import { findHistory } from '../months/find-history.ts';
import { findMainBlock } from '../months/find-main-block.ts';
import { monthNotePath } from '../months/month-note-path.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { budgetTotals } from '../totals/budget-totals.ts';
import { pluginVersionWarning } from '../vault/plugin-version-warning.ts';
import { planDigest } from './plan-digest.ts';
import { readNumberProperty } from './read-number-property.ts';

export async function buildPlan(context: CommandContext, month: string, options: { cacheOnly?: boolean; targetText?: string | null } = {}): Promise<Plan> {
  const { root, settings, today, fetchJson } = context;
  const { source, earlier } = findHistory(root, settings, month);

  checkBlockShape(source);

  const targetPath = monthNotePath(root, settings, month);
  // A caller that also edits the note passes the text it read, so both use one read.
  const targetText = options.targetText !== undefined ? options.targetText : existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : null;
  const exists = targetText !== null;
  const targetBlock = targetText === null ? null : findMainBlock(targetText);
  const hasRows =
    targetBlock !== null &&
    [...parseBudget(targetBlock.code).rows.values()].some((list) => {
      return list.length > 0;
    });
  const { rates, warnings: rateWarnings } = await getRates({ root, settings, today, fetchJson, cacheOnly: options.cacheOnly });
  const result = carryOver({ source, earlier, settings, rates });
  const versionWarning = pluginVersionWarning(root);
  const warnings = [...(versionWarning === null ? [] : [versionWarning]), ...rateWarnings, ...result.warnings];

  return {
    target: { month, path: targetPath, exists, hasRows },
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
      targetText,
      rates,
      settings,
    }),
  };
}

function incomeOriginal(context: CommandContext, text: string): { amount: number; code: string } | null {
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
