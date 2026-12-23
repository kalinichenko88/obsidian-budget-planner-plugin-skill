import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { runConvert } from '../skills/budget-planner/scripts/commands/convert.ts';
import { buildPlan } from '../skills/budget-planner/scripts/commands/plan.ts';
import { runSummary } from '../skills/budget-planner/scripts/commands/summary.ts';
import type { CommandContext } from '../skills/budget-planner/scripts/models/command-context.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';
import { nbg } from './helpers/nbg.ts';

function setup(): CommandContext {
  const root = copyVault();

  return {
    root,
    settings: readSettings(root),
    today: new Date(2026, 11, 20),
    fetchJson: async () => {
      return nbg;
    },
  };
}

describe('buildPlan', () => {
  test('plans the month after the source', async () => {
    const plan = await buildPlan(setup(), '2027-01');

    assert.equal(plan.target.exists, true);
    assert.equal(plan.target.hasRows, false);
    assert.equal(plan.source.month, '2026-12');
    assert.equal(plan.source.income, 4149);
    assert.deepEqual(plan.source.incomeOriginal, { amount: 1500, code: 'EUR' });
    assert.deepEqual(plan.earlierMonths, ['2026-10', '2026-09', '2026-08']);
    assert.equal(plan.rows.length, 5);
    assert.equal(plan.totals.total, 2854);
    assert.deepEqual(plan.notes.goals, [{ path: 'Money/Goals.md', exists: false }]);
    assert.equal(plan.digest.length, 16);
  });

  test('cacheOnly without saved rates fails', async () => {
    await assert.rejects(buildPlan(setup(), '2027-01', { cacheOnly: true }), /no saved rates/);
  });

  test('refuses a source block that does not start a line, and names the note', async () => {
    for (const prefix of ['  ', '> ']) {
      const context = setup();
      const path = join(context.root, 'Journal/Monthly/2026-12.md');
      const text = readFileSync(path, 'utf8').replace(/^```budget\n[\s\S]*?^```$/m, (block) => {
        return block.replace(/^/gm, prefix);
      });

      writeFileSync(path, text);

      await assert.rejects(buildPlan(context, '2027-01'), /2026-12\.md: each line of the budget block must be a row/);
    }
  });

  test('refuses a source block that runs on past a line that is not a row or a category, and names the line', async () => {
    const context = setup();
    const path = join(context.root, 'Journal/Monthly/2026-12.md');
    // No closing fence: the plugin's regex ends the block at the fence of the code block, past the notes.
    const probe = '```budget\nFixed:\n\t[ ] | Rent | 100\n\n## Notes of the month, written on one long line\nmy notes\n\n```\ncode\n```';

    writeFileSync(path, readFileSync(path, 'utf8').replace(/^```budget\n[\s\S]*?^```$/m, probe));

    // The line is cut to 40 characters.
    await assert.rejects(buildPlan(context, '2027-01'), /2026-12\.md: each line of the budget block must be a row .*"## Notes of the month, written on one lo…"$/);
  });
});

describe('runSummary', () => {
  test('sums the month and the income', () => {
    const summary = runSummary(setup(), '2026-12');

    assert.equal(summary.income, 4149);
    assert.equal(summary.left, 1259);
    assert.equal(summary.totals.total, 2890);
  });

  test('warns when the income property is not a number', () => {
    const context = setup();
    const path = join(context.root, 'Journal/Monthly/2026-12.md');

    writeFileSync(path, readFileSync(path, 'utf8').replace('total: 4149', 'total: abc'));

    const summary = runSummary(context, '2026-12');

    assert.equal(summary.income, null);
    assert.ok(summary.warnings.includes('The property "total" holds "abc", which is not a number.'));
  });

  test('a month without a block is an error that names the path', () => {
    assert.throws(() => {
      return runSummary(setup(), '2030-01');
    }, /2030-01\.md/);
  });
});

describe('runConvert', () => {
  test('converts at the rate of the run day', async () => {
    const out = await runConvert(setup(), 100, 'EUR');

    assert.deepEqual(out, { amount: 100, code: 'EUR', base: 'GEL', result: 277, rate: 2.766, date: '2026-12-23', warnings: [] });
  });

  test('refuses an amount that is not a number', async () => {
    await assert.rejects(runConvert(setup(), Number.NaN, 'EUR'), /amount: must be a number, got NaN/);
  });

  test('refuses a code without a rate', async () => {
    await assert.rejects(runConvert(setup(), 100, 'XYZ'), /no rate for XYZ/);
  });

  test('gives the warning of older saved rates when NBG does not answer', async () => {
    const context = setup();
    const old = { source: 'nbg', base: 'GEL', date: '2026-12-15', fetchedOn: '2026-12-15', perUnit: { USD: 2.6, EUR: 2.8 } };

    writeFileSync(join(context.root, '.budget-planner/rates.json'), JSON.stringify(old));

    const out = await runConvert(
      {
        ...context,
        fetchJson: async () => {
          throw new Error('offline');
        },
      },
      100,
      'EUR',
    );

    assert.equal(out.result, 280);
    assert.deepEqual(out.warnings, ['NBG did not answer: rates of 2026-12-15 from rates.json']);
  });
});
