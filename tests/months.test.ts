import assert from 'node:assert/strict';
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { addMonths } from '../skills/budget-planner/scripts/months/add-months.ts';
import { findHistory } from '../skills/budget-planner/scripts/months/find-history.ts';
import { findMainBlock } from '../skills/budget-planner/scripts/months/find-main-block.ts';
import { parseMonthArgument } from '../skills/budget-planner/scripts/months/parse-month-argument.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';
import { withSettings } from './helpers/with-settings.ts';

describe('addMonths', () => {
  test('crosses the year both ways', () => {
    assert.equal(addMonths('2026-12', 1), '2027-01');
    assert.equal(addMonths('2027-01', -1), '2026-12');
    assert.equal(addMonths('2026-03', -24), '2024-03');
  });
});

describe('parseMonthArgument', () => {
  const today = new Date(2026, 11, 20);

  test('defaults to the next month', () => {
    assert.equal(parseMonthArgument(undefined, today), '2027-01');
  });

  test('accepts the current month', () => {
    assert.equal(parseMonthArgument('2026-12', today), '2026-12');
  });

  test('refuses a past month', () => {
    assert.throws(() => {
      return parseMonthArgument('2026-11', today);
    }, /the skill does not change past months/);
  });

  test('refuses a bad month and names it', () => {
    assert.throws(() => {
      return parseMonthArgument('2026-13', today);
    }, /2026-13/);
    assert.throws(() => {
      return parseMonthArgument('2026-00', today);
    }, /2026-00/);
    assert.throws(() => {
      return parseMonthArgument('next', today);
    }, /next/);
  });
});

describe('findMainBlock', () => {
  test('returns the first of two blocks', () => {
    const text = '# x\n```budget\nA:\n\t[ ] | One | 1\n```\n\n```budget\nB:\n```\n';
    const block = findMainBlock(text);

    assert.ok(block);
    assert.equal(block.code, 'A:\n\t[ ] | One | 1\n');
    assert.equal(text.slice(block.start, block.end), '```budget\nA:\n\t[ ] | One | 1\n```');
  });

  test('finds a block in a CRLF note', () => {
    const text = '# x\r\n```budget\r\nA:\r\n\t[ ] | One | 1\r\n```\r\ntail\r\n';
    const block = findMainBlock(text);

    assert.ok(block);

    const slice = text.slice(block.start, block.end);

    assert.ok(slice.startsWith('```budget'));
    assert.ok(slice.endsWith('```'));
  });

  test('returns null with no block', () => {
    assert.equal(findMainBlock('# nothing\n'), null);
  });
});

describe('findHistory', () => {
  test('takes the latest month with a row, then 3 earlier, skipping a gap', () => {
    const root = copyVault();

    // A fourth earlier month with a budget, past the 3.
    cpSync(join(root, 'Journal/Monthly/2026-08.md'), join(root, 'Journal/Monthly/2026-07.md'));

    const history = findHistory(root, readSettings(root), '2027-01');

    assert.equal(history.source.month, '2026-12');
    assert.equal(history.source.path, join(root, 'Journal/Monthly/2026-12.md'));
    assert.equal(history.source.block.code.startsWith('Fixed:'), true);
    assert.equal(history.source.budget.categories.size, 3);
    assert.deepEqual(
      history.earlier.map((note) => {
        return note.month;
      }),
      ['2026-10', '2026-09', '2026-08'],
    );
  });

  test('skips a note whose main block has no row', () => {
    const root = copyVault();
    const history = findHistory(root, readSettings(root), '2027-02');

    assert.equal(history.source.month, '2026-12');
  });

  test('works with a Cyrillic path', () => {
    const root = copyVault();
    const from = join(root, 'Journal/Monthly');
    const to = join(root, 'Журнал');

    mkdirSync(to);

    for (const name of readdirSync(from)) {
      cpSync(join(from, name), join(to, `Monthly ${name}`));
    }

    rmSync(from, { recursive: true });

    withSettings({ monthNote: 'Журнал/Monthly {YYYY}-{MM}.md' }, root);

    const history = findHistory(root, readSettings(root), '2027-01');

    assert.deepEqual(
      [history.source, ...history.earlier].map((note) => {
        return note.month;
      }),
      ['2026-12', '2026-10', '2026-09', '2026-08'],
    );
  });

  test('throws with no note', () => {
    const root = copyVault();

    rmSync(join(root, 'Journal'), { recursive: true });

    assert.throws(
      () => {
        return findHistory(root, readSettings(root), '2027-01');
      },
      /no month with a budget in the 24 months before 2027-01/,
    );
  });
});
