import assert from 'node:assert/strict';
import fs, {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, mock, test } from 'node:test';

import { buildPlan } from '../skills/budget-planner/scripts/commands/plan.ts';
import { runWrite } from '../skills/budget-planner/scripts/commands/write.ts';
import { readProperty } from '../skills/budget-planner/scripts/front-matter/read-property.ts';
import { findMainBlock } from '../skills/budget-planner/scripts/months/find-main-block.ts';
import type { CommandContext } from '../skills/budget-planner/scripts/models/command-context.ts';
import type { Plan } from '../skills/budget-planner/scripts/models/plan.ts';
import type { WriteInput } from '../skills/budget-planner/scripts/models/write-input.ts';
import { parseBudget } from '../skills/budget-planner/scripts/plugin/parse-budget.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';
import { nbg } from './helpers/nbg.ts';

const MONTH = '2027-01';

type Setup = { context: CommandContext; plan: Plan; path: string; calls: { count: number } };

// The plan run saves rates.json; the write context then fails on any fetch, and counts it.
async function setup(edit?: (text: string) => string): Promise<Setup> {
  const root = copyVault();
  const settings = readSettings(root);
  const today = new Date(2026, 11, 20);
  const first: CommandContext = {
    root,
    settings,
    today,
    fetchJson: async () => {
      return nbg;
    },
  };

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

      throw new Error('the write context makes no request');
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

// The digest of a plan of the note as it is now. Where the check refuses, plan refuses too:
// the old digest then serves, and write must refuse before the digest.
async function digestOf(s: Setup): Promise<string> {
  return buildPlan(s.context, MONTH, { cacheOnly: true }).then(
    (plan) => {
      return plan.digest;
    },
    () => {
      return s.plan.digest;
    },
  );
}

function backupOf(s: Setup): string {
  return join(s.context.root, '.budget-planner/backup', `${MONTH}.md`);
}

// A full disk: each of the first `count` writes to `path` puts part of the data, then throws.
async function withFailedWrites(path: string, count: number, run: () => Promise<void>): Promise<void> {
  const write = fs.writeFileSync;
  let left = count;

  mock.method(fs, 'writeFileSync', (file: fs.PathOrFileDescriptor, data: string | NodeJS.ArrayBufferView, options?: fs.WriteFileOptions) => {
    if (file !== path || left === 0) {
      write(file, data, options);

      return;
    }

    left -= 1;
    write(file, String(data).slice(0, 10));
    throw new Error('ENOSPC: no space left on device');
  });
  syncBuiltinESMExports();

  try {
    await run();
  } finally {
    mock.restoreAll();
    syncBuiltinESMExports();
  }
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

  test('an edit of rates.json after the plan is refused', async () => {
    const s = await setup();
    const file = `${s.context.root}/.budget-planner/rates.json`;

    writeFileSync(file, readFileSync(file, 'utf8').replace(/"EUR": [\d.]+/, '"EUR": 2.9'));

    await assertRefused(s, {}, /changed after the plan/);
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

  test('a write that fails part way puts the note back and leaves no backup', async () => {
    const s = await setup();
    const before = readFileSync(s.path);
    const files = readdirSync(dirname(s.path));

    await withFailedWrites(s.path, 1, async () => {
      await assert.rejects(runWrite(s.context, input(s.plan)), { message: 'ENOSPC: no space left on device' });
    });

    assert.deepEqual(readFileSync(s.path), before);
    assert.deepEqual(readdirSync(dirname(s.path)), files);
    assert.equal(existsSync(backupOf(s)), false);
  });

  test('a failed write whose restore fails too keeps the backup and names it', async () => {
    const s = await setup();
    const before = readFileSync(s.path, 'utf8');

    await withFailedWrites(s.path, 2, async () => {
      await assert.rejects(runWrite(s.context, input(s.plan)), (error) => {
        assert.ok(error instanceof Error);
        assert.match(error.message, /^ENOSPC: no space left on device; the restore failed too/);
        assert.ok(error.message.endsWith(backupOf(s)));

        return true;
      });
    });

    assert.equal(readFileSync(backupOf(s), 'utf8'), before);
  });

  test('a backup that fails part way is removed, and the note is unchanged', async () => {
    const s = await setup();

    await withFailedWrites(backupOf(s), 1, async () => {
      await assertRefused(s, {}, /ENOSPC/);
    });

    assert.equal(existsSync(backupOf(s)), false);
  });

  test('a backup that a failed write left stops the next write', async () => {
    const s = await setup();

    mkdirSync(dirname(backupOf(s)), { recursive: true });
    writeFileSync(backupOf(s), 'old text');

    await assertRefused(s, {}, /backup\/2027-01\.md holds the text of a note before a failed write/);
    assert.equal(readFileSync(backupOf(s), 'utf8'), 'old text');
  });

  test("a write keeps the note's inode and mode", async () => {
    const s = await setup();

    chmodSync(s.path, 0o600);

    const { ino } = statSync(s.path);

    await runWrite(s.context, input(s.plan));

    const after = statSync(s.path);

    assert.equal(after.ino, ino);
    assert.equal(after.mode & 0o777, 0o600);
    assert.equal(readProperty(readFileSync(s.path, 'utf8'), 'total'), '4149');
  });

  test('a write through a linked note keeps the link', async () => {
    const s = await setup();
    const real = join(mkdtempSync(join(tmpdir(), 'notes-')), 'real.md');

    renameSync(s.path, real);
    symlinkSync(real, s.path);
    await runWrite(s.context, input(s.plan));

    assert.ok(lstatSync(s.path).isSymbolicLink());
    assert.equal(readProperty(readFileSync(real, 'utf8'), 'total'), '4149');
  });

  test('a main block whose fences are not lines of their own is refused, and the note is unchanged', async () => {
    const blocks = [
      '- Budget\n  ```budget\n  ```', // in a list item
      '> ```budget\n> ```', // in a callout
      '- Budget\n  ```budget\n```', // in a list item, closed at the start of a line
      '```budget\n  ```', // an indented closing fence
      '```budget\n  ```\n\n```\ncode\n```', // the same, before a code block with no language
      '```budget', // no closing fence
    ];

    for (const block of blocks) {
      const s = await setup();

      writeFileSync(s.path, readFileSync(s.path, 'utf8').replace('```budget\n```', `${block}\n\n\`\`\`dataview\nLIST\n\`\`\``));

      // Without the check, plan reads the block up to the dataview fence, and write with its digest replaces that span.
      await assertRefused(s, { expect: await digestOf(s) }, /2027-01\.md: each line of the budget block must be a row/);
    }
  });

  test('a main block that runs on to a code block with no language is refused, and the note is unchanged', async () => {
    const s = await setup();
    // No closing fence: the plugin's regex ends the block at the fence of the code block, past the notes.
    const probe = '```budget\nFixed:\n\t[ ] | Rent | 100\n\n## Notes\nmy notes\n\n```\ncode\n```\n';

    writeFileSync(s.path, readFileSync(s.path, 'utf8').replace('```budget\n```\n', probe));

    await assertRefused(
      s,
      { expect: await digestOf(s), replace: true },
      /2027-01\.md: each line of the budget block must be a row .*\. The first other line is "## Notes"$/,
    );
  });

  test('a closing fence of four backticks is accepted', async () => {
    // CommonMark lets a closing fence be longer than the opening one.
    const s = await setup((text) => {
      return text.replace('```budget\n```', '```budget\n````');
    });

    await runWrite(s.context, input(s.plan));

    const text = readFileSync(s.path, 'utf8');

    assert.ok(parsedMain(text).rows.size > 0);
    assert.match(text, /^````$/m);
  });

  test('a main block with categories only and blank lines is accepted', async () => {
    const s = await setup((text) => {
      return text.replace('```budget\n```', '```budget\nFixed:\n\nSavings:\n\n```');
    });

    await runWrite(s.context, input(s.plan));

    assert.ok(parsedMain(readFileSync(s.path, 'utf8')).rows.size > 0);
  });
});
