import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { planDigest } from '../skills/budget-planner/scripts/commands/plan-digest.ts';
import type { Rates } from '../skills/budget-planner/scripts/models/rates.ts';
import type { Settings } from '../skills/budget-planner/scripts/models/settings.ts';
import { findMainBlock } from '../skills/budget-planner/scripts/months/find-main-block.ts';
import { parseBudget } from '../skills/budget-planner/scripts/plugin/parse-budget.ts';
import { budgetTotals } from '../skills/budget-planner/scripts/totals/budget-totals.ts';
import { incomeSummary } from '../skills/budget-planner/scripts/totals/income-summary.ts';

const note = readFileSync(new URL('./fixtures/vault/Journal/Monthly/2026-12.md', import.meta.url), 'utf8');
const totals = budgetTotals(parseBudget(findMainBlock(note)?.code ?? ''));

describe('budgetTotals', () => {
  test('sums each category and the whole block', () => {
    assert.deepEqual(
      totals.categories.map((c) => {
        return [c.name, c.total];
      }),
      [
        ['Fixed', 1330],
        ['Savings', 360],
        ['Spending', 1200],
      ],
    );
    assert.equal(totals.total, 2890);
    assert.equal(totals.display, '2,890');
  });

  test('keeps an empty category with total 0', () => {
    const empty = budgetTotals(parseBudget('A:\n\t[ ] | One | 1\nEmpty:'));

    assert.deepEqual(
      empty.categories.map((c) => {
        return [c.name, c.total];
      }),
      [
        ['A', 1],
        ['Empty', 0],
      ],
    );
  });
});

describe('incomeSummary', () => {
  test('gives what is left and the shares', () => {
    const summary = incomeSummary(totals, 4000);

    assert.equal(summary.left, 1110);
    assert.equal(summary.shares?.[0]?.name, 'Fixed');
    assert.equal(summary.shares?.[0]?.percent, 33);
  });

  test('is null with no income or income 0', () => {
    for (const income of [null, 0]) {
      assert.deepEqual(incomeSummary(totals, income), { income, left: null, shares: null });
    }
  });
});

describe('planDigest', () => {
  const rates: Rates = { source: 'nbg', base: 'GEL', date: '2026-12-01', fetchedOn: '2026-12-01', perUnit: { USD: 2.7 } };

  const settings: Settings = { monthNote: 'a', baseCurrency: 'GEL', currencies: {}, rates: { source: 'nbg' }, income: { property: 'total' }, notes: { goals: [], debts: [] } };
  const base = { sourceBlock: 'x', earlierBlocks: [{ month: '2026-11', code: 'y' }], targetText: 'abc', rates, settings };

  test('is equal for equal parts and changes with the target text', () => {
    const a = planDigest(base);

    assert.match(a, /^[0-9a-f]{16}$/);
    assert.equal(a, planDigest(base));
    assert.notEqual(a, planDigest({ ...base, targetText: 'abd' }));
    assert.notEqual(a, planDigest({ ...base, earlierBlocks: [{ month: '2026-11', code: 'z' }] }));
    assert.notEqual(a, planDigest({ ...base, settings: { ...settings, baseCurrency: 'USD' } }));
    assert.notEqual(a, planDigest({ ...base, rates: { ...rates, perUnit: { USD: 2.8 } } }));
    assert.notEqual(a, planDigest({ ...base, sourceBlock: 'w' }));
  });
});
