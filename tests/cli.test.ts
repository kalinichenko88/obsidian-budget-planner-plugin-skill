import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { localDate } from '../skills/budget-planner/scripts/months/local-date.ts';
import { copyVault } from './helpers/copy-vault.ts';

const budget = new URL('../skills/budget-planner/scripts/budget.ts', import.meta.url).pathname;

// Each run first saves rates with today's date, so the script makes no request.
// They are the per-unit rates of tests/fixtures/nbg.json, written out here.
function cli(root: string, ...args: string[]) {
  const dir = join(root, '.budget-planner');
  const rates = {
    source: 'nbg',
    base: 'GEL',
    date: '2026-12-23',
    fetchedOn: localDate(new Date()),
    perUnit: { EUR: 2.766, JPY: 0.017, USD: 2.5843 },
  };

  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'rates.json'), JSON.stringify(rates));

  return spawnSync(process.execPath, [budget, ...args, '--vault', root], { encoding: 'utf8' });
}

// The script refuses a past month: 2027-01, or the current month once 2027-01 is past.
// ponytail: the source 2026-12 stays within the 24-month look-back only up to a target of 2028-12; move the fixture months then.
function targetMonth(): string {
  const current = localDate(new Date()).slice(0, 7);

  return current > '2027-01' ? current : '2027-01';
}

// A vault with an empty note for the target month, and the digest of its plan.
function planned(): { root: string; month: string; path: string; plan: unknown; digest: string } {
  const root = copyVault();
  const month = targetMonth();
  const path = join(root, `Journal/Monthly/${month}.md`);

  writeFileSync(path, readFileSync(join(root, 'Journal/Monthly/2027-01.md'), 'utf8'));

  const plan = json(cli(root, 'plan', '--month', month));

  return { root, month, path, plan, digest: String(field(plan, 'digest')) };
}

function json(run: ReturnType<typeof cli>): unknown {
  assert.equal(run.status, 0, run.stderr);

  return JSON.parse(run.stdout);
}

function field(value: unknown, name: string): unknown {
  assert.ok(typeof value === 'object' && value !== null && name in value, `no field ${name}`);

  return Reflect.get(value, name);
}

function idByName(list: unknown, name: string): string {
  assert.ok(Array.isArray(list));

  const row: unknown = list.find((entry: unknown) => {
    return field(entry, 'name') === name;
  });
  const id = field(row, 'id');

  assert.equal(typeof id, 'string', `no row ${name}`);

  return String(id);
}

describe('the command line', () => {
  test('plan, write and summary make the target month', () => {
    const { root, month, path, plan, digest } = planned();
    const gift = idByName(field(plan, 'rows'), 'Birthday gift');
    const gym = idByName(field(plan, 'missingRows'), 'Gym');
    const written = json(
      cli(root, 'write', '--month', month, '--expect', digest, '--income', '1500', '--income-currency', 'EUR', '--drop', gift, '--add', gym),
    );
    const summary = json(cli(root, 'summary', '--month', month));
    const total = field(field(summary, 'totals'), 'total');

    assert.deepEqual(written, summary);
    assert.equal(field(summary, 'income'), 4149);
    assert.equal(typeof total, 'number');
    assert.equal(field(summary, 'left'), 4149 - Number(total));

    const note = readFileSync(path, 'utf8');

    assert.match(note, /\| Gym +\| 60$/m);
    assert.doesNotMatch(note, /Birthday gift/);
    assert.match(note, /^total_eur: 1500$/m);
  });

  test('write with no --income-currency takes the income in the base currency', () => {
    const { root, month, path, digest } = planned();

    assert.equal(field(json(cli(root, 'write', '--month', month, '--expect', digest, '--income', '4000')), 'income'), 4000);
    assert.doesNotMatch(readFileSync(path, 'utf8'), /^total_/m);
  });

  test('write refuses an empty --income', () => {
    const run = cli(copyVault(), 'write', '--expect', 'x', '--income', '');

    assert.equal(run.status, 1);
    assert.match(run.stderr, /^error: income must be a number, not below 0: NaN\n$/);
  });

  test('refuses a past month', () => {
    const run = cli(copyVault(), 'plan', '--month', '2026-11');

    assert.equal(run.status, 1);
    assert.match(run.stderr, /^error: .*the skill does not change past months\n$/);
  });

  test('convert prints JSON', () => {
    assert.equal(field(json(cli(copyVault(), 'convert', '100', 'EUR')), 'result'), 277);
  });

  test('summary reads a past month', () => {
    assert.equal(field(json(cli(copyVault(), 'summary', '--month', '2026-12')), 'left'), 1259);
  });

  test('runs through a linked skill folder', () => {
    const link = join(mkdtempSync(join(tmpdir(), 'skills-')), 'budget-planner');

    symlinkSync(new URL('../skills/budget-planner', import.meta.url), link);

    const run = spawnSync(process.execPath, [join(link, 'scripts/budget.ts'), 'summary', '--month', '2026-12', '--vault', copyVault()], {
      encoding: 'utf8',
    });

    assert.equal(field(json(run), 'left'), 1259);
  });

  test('write without --expect fails', () => {
    const run = cli(copyVault(), 'write');

    assert.equal(run.status, 1);
    assert.match(run.stderr, /^error: write: --expect is required\n$/);
  });
});
