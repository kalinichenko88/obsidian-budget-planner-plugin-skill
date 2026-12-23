import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { amountWarnings } from '../skills/budget-planner/scripts/carry-over/amount-warnings.ts';
import { carryOver } from '../skills/budget-planner/scripts/carry-over/carry-over.ts';
import { checkBlockShape } from '../skills/budget-planner/scripts/carry-over/check-block-shape.ts';
import { rowKey } from '../skills/budget-planner/scripts/carry-over/row-key.ts';
import { toBudget } from '../skills/budget-planner/scripts/carry-over/to-budget.ts';
import type { MonthNote } from '../skills/budget-planner/scripts/models/month-note.ts';
import type { Rates } from '../skills/budget-planner/scripts/models/rates.ts';
import { findHistory } from '../skills/budget-planner/scripts/months/find-history.ts';
import { formatBudget } from '../skills/budget-planner/scripts/plugin/format-budget.ts';
import { parseBudget } from '../skills/budget-planner/scripts/plugin/parse-budget.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';

const RATES: Rates = {
  source: 'nbg',
  base: 'GEL',
  date: '2026-12-23',
  fetchedOn: '2026-12-23',
  perUnit: { USD: 2.5843, EUR: 2.766 },
};

function setup() {
  const root = copyVault();
  const settings = readSettings(root);
  const { source, earlier } = findHistory(root, settings, '2027-01');

  return { settings, source, earlier };
}

function noteOf(code: string, month = '2026-12'): MonthNote {
  return {
    month,
    path: `/vault/${month}.md`,
    text: '',
    block: { start: 0, end: 0, code },
    budget: parseBudget(code),
  };
}

describe('rowKey', () => {
  test('trims, lowers, collapses and drops a trailing mark', () => {
    assert.equal(rowKey(' Rent   Flat. '), 'rent flat');
    assert.equal(rowKey('Tax:'), 'tax');
    assert.equal(rowKey('Новая  Книга.'), 'новая книга');
  });
});

describe('carryOver', () => {
  test('carries the source rows, unticked and converted', () => {
    const { settings, source, earlier } = setup();
    const result = carryOver({ source, earlier, settings, rates: RATES });
    const byName = Object.fromEntries(
      result.rows.map((row) => {
        return [row.name, row];
      }),
    );

    assert.equal(result.rows.length, 5);
    assert.deepEqual(
      result.rows.map((row) => {
        return row.id;
      }),
      ['r1', 'r2', 'r3', 'r4', 'r5'],
    );
    assert.equal(byName.Rent.amount, 1292);
    assert.deepEqual(byName.Rent.converted, { from: 500, code: 'USD', rate: 2.5843 });
    assert.equal(byName.Save.amount, 332);
    assert.equal(byName.Save.converted?.from, 120);
    assert.equal(byName.Phone.amount, 30);
    assert.equal(byName.Phone.converted, null);
    assert.equal(byName.Rent.category, 'Fixed');
    assert.equal(byName.Rent.categoryId, 'c1');
    assert.deepEqual(result.warnings, []);
  });

  test('flags the new row and the missing row', () => {
    const { settings, source, earlier } = setup();
    const result = carryOver({ source, earlier, settings, rates: RATES });

    assert.deepEqual(result.newRowIds, ['r5']);
    assert.equal(result.missingRows.length, 1);

    const [gym] = result.missingRows;

    assert.equal(gym.id, 'm1');
    assert.equal(gym.name, 'Gym');
    assert.equal(gym.amount, 60);
    assert.equal(gym.category, 'Spending');
    assert.equal(gym.categoryId, 'c3');
    assert.equal(gym.lastMonth, '2026-09');
  });

  test('a row in only one earlier month is not missing', () => {
    const source = noteOf('A:\n\t[ ] | Rent | 1');
    const earlier = [noteOf('A:\n\t[ ] | Rent | 1\n\t[ ] | Gym | 5', '2026-11'), noteOf('A:\n\t[ ] | Rent | 1', '2026-10')];
    const { settings } = setup();

    assert.deepEqual(carryOver({ source, earlier, settings, rates: RATES }).missingRows, []);
  });

  test('a trailing dot in a name keeps the row known', () => {
    const { settings, earlier } = setup();
    const source = noteOf('Fixed:\n\t[ ] | Phone. | 30\n\t[ ] | Rent | 5');
    const result = carryOver({ source, earlier, settings, rates: RATES });

    assert.deepEqual(result.newRowIds, []);
  });

  test('a missing row of an unknown category gets a new:<name> id', () => {
    const { settings } = setup();
    const source = noteOf('A:\n\t[ ] | Rent | 1');
    const earlier = [
      noteOf('A:\n\t[ ] | Rent | 1\nHealth:\n\t[ ] | Dentist | 40 | $10', '2026-11'),
      noteOf('Health:\n\t[ ] | Dentist | 30', '2026-10'),
    ];
    const [dentist] = carryOver({ source, earlier, settings, rates: RATES }).missingRows;

    assert.equal(dentist.categoryId, 'new:Health');
    assert.equal(dentist.amount, 26);
  });

  test('warns on a raw amount with a comma or a space', () => {
    const { settings } = setup();
    const source = noteOf('A:\n\t[ ] | Rent | 1 500,50');
    const result = carryOver({ source, earlier: [source], settings, rates: RATES });

    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /Rent/);
    assert.match(result.warnings[0], /2026-12/);
    assert.equal(amountWarnings(source.budget).length, 1);
  });

  test('an ambiguous comment keeps the amount and warns', () => {
    const { settings } = setup();
    const source = noteOf('A:\n\t[ ] | Rent | 900 | $1,500');
    const result = carryOver({ source, earlier: [source], settings, rates: RATES });

    assert.equal(result.rows[0].amount, 900);
    assert.equal(result.rows[0].converted, null);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /Rent/);
    assert.match(result.warnings[0], /\$1,500/);
  });

  test('with no earlier month nothing is flagged', () => {
    const { settings, source } = setup();
    const result = carryOver({ source, earlier: [], settings, rates: RATES });

    assert.deepEqual(result.newRowIds, []);
    assert.deepEqual(result.missingRows, []);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /history too short/);
  });
});

describe('checkBlockShape', () => {
  test('rows above the first category: #57', () => {
    assert.throws(() => {
      checkBlockShape(noteOf('\t[ ] | A | 1\nX:\n\t[ ] | B | 2'));
    }, /\/vault\/2026-12\.md.*#57.*category line/);
  });

  test('no category line: #58', () => {
    assert.throws(() => {
      checkBlockShape(noteOf('\t[ ] | A | 1'));
    }, /\/vault\/2026-12\.md.*#58/);
  });

  test('a good block passes', () => {
    checkBlockShape(noteOf('X:\n\t[ ] | A | 1'));
  });
});

describe('toBudget', () => {
  test('puts an added row last in its category and ticks nothing', () => {
    const { settings, source, earlier } = setup();
    const result = carryOver({ source, earlier, settings, rates: RATES });
    const budget = toBudget(result.categories, result.rows, result.missingRows);
    const spending = budget.rows.get('c3') ?? [];

    assert.equal(spending.at(-1)?.name, 'Gym');
    assert.ok(!formatBudget(budget).includes('[x]'));
  });

  test('a new category goes to the end', () => {
    const { settings, source, earlier } = setup();
    const result = carryOver({ source, earlier, settings, rates: RATES });
    const health = { ...result.missingRows[0], categoryId: 'new:Health', category: 'Health' };
    const budget = toBudget(result.categories, result.rows, [health]);

    assert.deepEqual([...budget.categories.values()].at(-1), 'Health');
    assert.match(formatBudget(budget), /Health:\n\t\[ \] \| Gym\s+\| 60/);
  });

  test('an empty source category keeps its place', () => {
    const { settings } = setup();
    const source = noteOf('A:\n\t[ ] | One | 1\nEmpty:\nB:\n\t[ ] | Two | 2');
    const result = carryOver({ source, earlier: [], settings, rates: RATES });
    const budget = toBudget(result.categories, result.rows);

    assert.deepEqual([...budget.categories.values()], ['A', 'Empty', 'B']);
    assert.equal(formatBudget(budget), formatBudget(parseBudget('A:\n\t[ ] | One | 1\nEmpty:\nB:\n\t[ ] | Two | 2')));
  });
});
