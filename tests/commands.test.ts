import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { runConvert } from '../skills/budget-planner/scripts/commands/convert.ts';
import { buildPlan } from '../skills/budget-planner/scripts/commands/plan.ts';
import { runSummary } from '../skills/budget-planner/scripts/commands/summary.ts';
import type { CommandContext } from '../skills/budget-planner/scripts/models/command-context.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';

const NBG: unknown = JSON.parse(readFileSync(new URL('fixtures/nbg.json', import.meta.url), 'utf8'));
const BUDGET = new URL('../skills/budget-planner/scripts/budget.ts', import.meta.url).pathname;

function setup(): CommandContext {
  const root = copyVault();

  return { root, settings: readSettings(root), today: new Date(2026, 11, 20), fetchJson: async () => NBG };
}

function localDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function cli(root: string, ...args: string[]) {
  const dir = join(root, '.budget-planner');
  const rates = {
    source: 'nbg',
    base: 'GEL',
    date: '2026-12-23',
    fetchedOn: localDate(new Date()),
    perUnit: { EUR: 2.766, USD: 2.5843 },
  };

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'rates.json'), JSON.stringify(rates));

  return spawnSync(process.execPath, [BUDGET, ...args, '--vault', root], { encoding: 'utf8' });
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
});

describe('runSummary', () => {
  test('sums the month and the income', () => {
    const summary = runSummary(setup(), '2026-12');

    assert.equal(summary.income, 4149);
    assert.equal(summary.left, 1259);
    assert.equal(summary.totals.total, 2890);
  });

  test('a month without a block is an error that names the path', () => {
    assert.throws(() => runSummary(setup(), '2030-01'), /2030-01\.md/);
  });
});

describe('runConvert', () => {
  test('converts at the rate of the run day', async () => {
    const out = await runConvert(setup(), 100, 'EUR');

    assert.deepEqual(out, { amount: 100, code: 'EUR', base: 'GEL', result: 277, rate: 2.766, date: '2026-12-23' });
  });

  test('refuses a code without a rate', async () => {
    await assert.rejects(runConvert(setup(), 100, 'XYZ'), /no rate for XYZ/);
  });
});

describe('the command line', () => {
  test('refuses a past month', () => {
    const run = cli(copyVault(), 'plan', '--month', '2026-11');

    assert.equal(run.status, 1);
    assert.match(run.stderr, /^error: .*the skill does not change past months\n$/);
  });

  test('convert with an unknown code', () => {
    const run = cli(copyVault(), 'convert', '100', 'XYZ');

    assert.equal(run.status, 1);
    assert.match(run.stderr, /^error: no rate for XYZ\n$/);
  });

  test('convert prints JSON', () => {
    const run = cli(copyVault(), 'convert', '100', 'EUR');

    assert.equal(run.status, 0);
    assert.equal(JSON.parse(run.stdout).result, 277);
  });

  test('summary reads a past month', () => {
    const run = cli(copyVault(), 'summary', '--month', '2026-12');

    assert.equal(run.status, 0);
    assert.equal(JSON.parse(run.stdout).left, 1259);
  });

  test('write is not there yet', () => {
    assert.equal(cli(copyVault(), 'write').status, 1);
  });
});
