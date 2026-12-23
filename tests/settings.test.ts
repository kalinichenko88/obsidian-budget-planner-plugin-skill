import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, test } from 'node:test';

import { openVault } from '../skills/budget-planner/scripts/vault/open-vault.ts';
import { pluginVersionWarning } from '../skills/budget-planner/scripts/vault/plugin-version-warning.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';
import { withSettings } from './helpers/with-settings.ts';

const fixture = resolve(import.meta.dirname, 'fixtures/vault');

describe('openVault', () => {
  test('returns the absolute root of a vault', () => {
    assert.equal(openVault(fixture), fixture);
  });

  test('rejects a folder without .obsidian', () => {
    assert.throws(() => {
      return openVault(tmpdir());
    }, /not a vault/);
  });
});

describe('readSettings', () => {
  test('reads the fixture', () => {
    const expected = JSON.parse(readFileSync(join(fixture, '.budget-planner/settings.json'), 'utf8'));

    assert.deepEqual(readSettings(fixture), expected);
  });

  test('throws when the file is missing', () => {
    assert.throws(() => {
      return readSettings(tmpdir());
    }, /no settings: .*settings\.json/);
  });

  const bad: [string, Record<string, unknown>, RegExp][] = [
    ['lowercase base currency', { baseCurrency: 'gel' }, /baseCurrency/],
    ['marks not a list', { currencies: { USD: '$' } }, /currencies\.USD/],
    ['lowercase code', { currencies: { usd: ['$'] } }, /currencies\.usd/],
    ['unknown source', { rates: { source: 'ecb' } }, /rates\.source.*ecb/],
    ['base not GEL for nbg', { baseCurrency: 'EUR' }, /baseCurrency/],
    ['no {YYYY} in monthNote', { monthNote: 'Monthly.md' }, /monthNote/],
    ['no {MM} in monthNote', { monthNote: 'Journal/{YYYY}.md' }, /monthNote/],
    ['note outside the vault', { notes: { goals: ['../x.md'], debts: [] } }, /notes\.goals/],
    ['empty income property', { income: { property: '' } }, /income\.property/],
  ];

  for (const [name, override, pattern] of bad) {
    test(`rejects: ${name}`, () => {
      assert.throws(() => {
        return readSettings(withSettings(override));
      }, pattern);
    });
  }
});

describe('pluginVersionWarning', () => {
  test('is null for the expected version', () => {
    assert.equal(pluginVersionWarning(fixture), null);
  });

  test('names both versions on a mismatch', () => {
    const root = copyVault();

    writeFileSync(
      join(root, '.obsidian/plugins/budget-planner/manifest.json'),
      JSON.stringify({ id: 'budget-planner', version: '1.2.8' }),
    );

    const warning = pluginVersionWarning(root);

    assert.match(warning ?? '', /1\.2\.8/);
    assert.match(warning ?? '', /1\.3\.0/);
  });

  test('works from a folder with a space in its path', async () => {
    const scripts = join(mkdtempSync(join(tmpdir(), 'skill ')), 'scripts');

    mkdirSync(scripts);
    cpSync(resolve(import.meta.dirname, '../skills/budget-planner/scripts/vault'), join(scripts, 'vault'), { recursive: true });
    cpSync(resolve(import.meta.dirname, '../skills/budget-planner/scripts/plugin'), join(scripts, 'plugin'), { recursive: true });

    const copy = await import(join(scripts, 'vault/plugin-version-warning.ts'));

    assert.equal(copy.pluginVersionWarning(fixture), null);
  });

  test('says when the plugin is not installed', () => {
    assert.match(pluginVersionWarning(tmpdir()) ?? '', /not installed/);
  });
});
