import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, test } from 'node:test';

import { buildPlan } from '../skills/budget-planner/scripts/commands/plan.ts';
import { runWrite, type WriteInput } from '../skills/budget-planner/scripts/commands/write.ts';
import { readProperty } from '../skills/budget-planner/scripts/front-matter/read-property.ts';
import { findMainBlock } from '../skills/budget-planner/scripts/months/find-main-block.ts';
import type { CommandContext } from '../skills/budget-planner/scripts/models/command-context.ts';
import type { Plan } from '../skills/budget-planner/scripts/models/plan.ts';
import { parseBudget } from '../skills/budget-planner/scripts/plugin/parse-budget.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';

const NBG: unknown = JSON.parse(readFileSync(new URL('fixtures/nbg.json', import.meta.url), 'utf8'));
const BUDGET = new URL('../skills/budget-planner/scripts/budget.ts', import.meta.url).pathname;
const MONTH = '2027-01';

type Setup = { context: CommandContext; plan: Plan; path: string; calls: { count: number } };

// The plan run saves rates.json; the write context then fails on any fetch.
async function setup(edit?: (text: string) => string): Promise<Setup> {
  const root = copyVault();
  const settings = readSettings(root);
  const today = new Date(2026, 11, 20);
  const first: CommandContext = { root, settings, today, fetchJson: async () => NBG };

  await buildPlan(first, MONTH);

  const path = `${root}/Journal/Monthly/${MONTH}.md`;

  if (edit) {
    writeFileSync(path, edit(readFileSync(path, 'utf8')));
  }

  const calls = { count: 0 };
  const context: CommandContext = {
    root,
    settings,
    today,
    fetchJson: async () => {
      calls.count += 1;

      return NBG;
    },
  };
  const plan = await buildPlan(context, MONTH, { cacheOnly: true });

  return { context, plan, path, calls };
}

function idOf(plan: Plan, name: string): string {
  const row = [...plan.rows, ...plan.missingRows].find((entry) => {
    return entry.name === name;
  });

  assert.ok(row, `no row ${name}`);

  return row.id;
}

function input(plan: Plan, extra: Partial<WriteInput> = {}): WriteInput {
  return { month: MONTH, expect: plan.digest, income: 1500, incomeCurrency: 'EUR', drop: [], add: [], replace: false, ...extra };
}

function parsedMain(text: string) {
  const block = findMainBlock(text);

  assert.ok(block);

  return parseBudget(block.code);
}

async function assertRefused(s: Setup, extra: Partial<WriteInput>, pattern: RegExp): Promise<void> {
  const before = readFileSync(s.path, 'utf8');

  await assert.rejects(runWrite(s.context, input(s.plan, extra)), pattern);
  assert.equal(readFileSync(s.path, 'utf8'), before);
}

describe('runWrite', () => {
  test('writes the block and the income, and keeps the rest of the note', async () => {
    const s = await setup();
    const before = readFileSync(s.path, 'utf8');
    const afterBlock = before.slice(findMainBlock(before)?.end);
    const summary = await runWrite(
      s.context,
      input(s.plan, { drop: [idOf(s.plan, 'Birthday gift')], add: [idOf(s.plan, 'Gym')] }),
    );
    const text = readFileSync(s.path, 'utf8');
    const budget = parsedMain(text);
    const rows = [...budget.rows.values()].flat();

    assert.deepEqual(
      rows.map((row) => {
        return [row.name, row.amount, row.comment, row.checked];
      }),
      [
        ['Rent', 1292, '$500', false],
        ['Phone', 30, '', false],
        ['Save', 332, '120 euro', false],
        ['Groceries', 1000, '', false],
        ['Gym', 60, '', false],
      ],
    );
    assert.equal(rows.at(-1)?.name, 'Gym');
    assert.equal(readProperty(text, 'total'), '4149');
    assert.equal(readProperty(text, 'total_eur'), '1500');
    assert.equal(text.slice(findMainBlock(text)?.end), afterBlock);
    assert.equal(summary.income, 4149);
    assert.equal(s.calls.count, 0);
  });

  test('keeps a second budget block byte-equal', async () => {
    const second = '\n```budget\nExtra:\n\t[ ] | Thing | 5\n```\n';
    const s = await setup((text) => {
      return text + second;
    });

    await runWrite(s.context, input(s.plan));

    assert.ok(readFileSync(s.path, 'utf8').endsWith(second));
  });

  test('writes the block with CRLF line ends in a CRLF note', async () => {
    const s = await setup((text) => {
      return text.replace(/\n/g, '\r\n');
    });

    await runWrite(s.context, input(s.plan));

    const text = readFileSync(s.path, 'utf8');

    assert.ok(!/[^\r]\n/.test(text));
    assert.equal(parsedMain(text).rows.size > 0, true);
  });

  test('an income in GEL writes the base property only', async () => {
    const s = await setup();

    await runWrite(s.context, input(s.plan, { income: 4000, incomeCurrency: 'GEL' }));

    const text = readFileSync(s.path, 'utf8');

    assert.equal(readProperty(text, 'total'), '4000');
    assert.equal(readProperty(text, 'total_eur'), null);
  });

  test('a wrong digest changes nothing', async () => {
    await assertRefused(await setup(), { expect: 'wrong' }, /changed after the plan/);
  });

  test('an edit of an earlier month after the plan is refused', async () => {
    const s = await setup();
    const earlier = `${s.context.root}/Journal/Monthly/2026-10.md`;

    writeFileSync(earlier, readFileSync(earlier, 'utf8').replace('```budget\n', '```budget\nExtra:\n\t[ ] | Surprise | 999\n'));

    await assertRefused(s, { add: [idOf(s.plan, 'Gym')] }, /changed after the plan/);
  });

  test('an edit of the target after the plan is refused', async () => {
    const s = await setup();

    writeFileSync(s.path, readFileSync(s.path, 'utf8').replace('```budget\n', '```budget\nMine:\n\t[ ] | Kept | 1\n'));

    await assertRefused(s, {}, /changed after the plan/);
    assert.match(readFileSync(s.path, 'utf8'), /Kept/);
  });

  test('a missing target note is refused', async () => {
    const s = await setup();
    const missing = await buildPlan(s.context, '2027-02', { cacheOnly: true });

    await assert.rejects(
      runWrite(s.context, { ...input(s.plan), month: '2027-02', expect: missing.digest }),
      /create the note of 2027-02 from your template first/,
    );
  });

  test('a note without a main block is refused', async () => {
    const s = await setup((text) => {
      return text.replace(/```budget\n```/, '');
    });

    await assertRefused(s, {}, /add an empty budget block to /);
  });

  test('a target with rows needs --replace', async () => {
    const s = await setup((text) => {
      return text.replace('```budget\n```', '```budget\nOld:\n\t[ ] | Old row | 7\n```');
    });

    await assertRefused(s, {}, /has rows: ask the person, then pass --replace/);
    await runWrite(s.context, input(s.plan, { replace: true }));

    const names = [...parsedMain(readFileSync(s.path, 'utf8')).rows.values()].flat().map((row) => {
      return row.name;
    });

    assert.ok(!names.includes('Old row'));
    assert.ok(names.includes('Rent'));
  });

  test('an unknown drop id or add id is refused and named', async () => {
    const s = await setup();

    await assertRefused(s, { drop: ['nope'] }, /--drop: no row has the id nope/);
    await assertRefused(s, { add: [idOf(s.plan, 'Rent')] }, /--add: no missing row has the id/);
  });

  test('an income that is not a number, or below 0, is refused', async () => {
    const s = await setup();

    await assertRefused(s, { income: Number.NaN }, /income must be/);
    await assertRefused(s, { income: -1 }, /income must be/);
  });

  test('an income currency without a rate gives the rate error', async () => {
    await assertRefused(await setup(), { incomeCurrency: 'XXX' }, /no rate for XXX/);
  });

  test('a block that the check cannot read back writes nothing', async () => {
    // The formatter strips trailing colons of a category name, so the read-back differs.
    const s = await setup();
    const sourcePath = `${s.context.root}/Journal/Monthly/2026-12.md`;

    writeFileSync(sourcePath, readFileSync(sourcePath, 'utf8').replace('Savings:', 'Savings::'));

    const plan = await buildPlan(s.context, MONTH, { cacheOnly: true });

    await assertRefused({ ...s, plan }, {}, /self-check failed: nothing written/);
  });
});

describe('write on the command line', () => {
  test('a missing required option is named', () => {
    const root = copyVault();
    const run = spawnSync(process.execPath, [BUDGET, 'write', '--vault', root], { encoding: 'utf8' });

    assert.equal(run.status, 1);
    assert.match(run.stderr, /--expect is required/);
  });
});
