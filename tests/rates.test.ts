import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { getRates } from '../skills/budget-planner/scripts/currency/get-rates.ts';
import type { FetchJson } from '../skills/budget-planner/scripts/models/fetch-json.ts';
import type { Rates } from '../skills/budget-planner/scripts/models/rates.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';
import { nbg } from './helpers/nbg.ts';
import { withSettings } from './helpers/with-settings.ts';

const today = new Date(2026, 11, 23, 12);

const OLD: Rates = {
  source: 'nbg',
  base: 'GEL',
  date: '2026-12-20',
  fetchedOn: '2026-12-20',
  perUnit: { USD: 2.6, EUR: 2.8 },
};

function counting(answer: () => unknown): { fetchJson: FetchJson; calls: string[] } {
  const calls: string[] = [];

  return {
    calls,
    fetchJson: async (url) => {
      calls.push(url);

      return answer();
    },
  };
}

function saveRates(root: string, rates: Rates): void {
  mkdirSync(join(root, '.budget-planner'), { recursive: true });
  writeFileSync(join(root, '.budget-planner/rates.json'), JSON.stringify(rates));
}

function withoutEur(): unknown {
  return JSON.parse(JSON.stringify(nbg).replace('"code":"EUR"', '"code":"XXX"'));
}

describe('getRates', () => {
  test('fetches once, reads the answer and saves rates.json', async () => {
    const root = copyVault();
    const stub = counting(() => {
      return nbg;
    });
    const settings = readSettings(root);
    const { rates, warnings } = await getRates({ root, settings, today, fetchJson: stub.fetchJson });

    assert.equal(rates.perUnit.USD, 2.5843);
    assert.equal(rates.perUnit.JPY, 1.7 / 100);
    assert.equal(rates.date, '2026-12-23');
    assert.equal(rates.fetchedOn, '2026-12-23');
    assert.deepEqual(warnings, []);
    assert.deepEqual(stub.calls, ['https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/']);

    const saved = readFileSync(join(root, '.budget-planner/rates.json'), 'utf8');

    assert.deepEqual(JSON.parse(saved), rates);
    assert.match(saved, /\n  "source"/);

    await getRates({ root, settings, today, fetchJson: stub.fetchJson });

    assert.equal(stub.calls.length, 1);
  });

  const failures: [string, () => unknown][] = [
    [
      'a thrown fetch',
      () => {
        throw new Error('offline');
      },
    ],
    [
      'an html answer',
      () => {
        return '<html>';
      },
    ],
    [
      'an empty list',
      () => {
        return [];
      },
    ],
    ['no entry for a code', withoutEur],
  ];

  for (const [name, answer] of failures) {
    test(`${name} falls back to rates.json`, async () => {
      const root = copyVault();

      saveRates(root, OLD);

      const { rates, warnings } = await getRates({
        root,
        settings: readSettings(root),
        today,
        fetchJson: counting(answer).fetchJson,
      });

      assert.deepEqual(rates, OLD);
      assert.deepEqual(warnings, ['NBG did not answer: rates of 2026-12-20 from rates.json']);
    });

    test(`${name} with no rates.json throws`, async () => {
      const root = copyVault();

      await assert.rejects(
        getRates({ root, settings: readSettings(root), today, fetchJson: counting(answer).fetchJson }),
        /allow the network for nbg\.gov\.ge/,
      );
    });
  }

  test('a failed save of rates.json is its own error, not the network error', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async (t) => {
    const root = copyVault();
    const dir = join(root, '.budget-planner');

    const stub = counting(() => {
      return nbg;
    });

    chmodSync(dir, 0o555);
    t.after(() => {
      chmodSync(dir, 0o755);
    });

    await assert.rejects(getRates({ root, settings: readSettings(root), today, fetchJson: stub.fetchJson }), /EACCES/);
  });

  test('a failed save of rates.json is no fallback to the saved rates', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async (t) => {
    const root = copyVault();
    const dir = join(root, '.budget-planner');
    const stub = counting(() => {
      return nbg;
    });

    saveRates(root, OLD);
    chmodSync(join(dir, 'rates.json'), 0o444);
    chmodSync(dir, 0o555);
    t.after(() => {
      chmodSync(dir, 0o755);
      chmodSync(join(dir, 'rates.json'), 0o644);
    });

    await assert.rejects(getRates({ root, settings: readSettings(root), today, fetchJson: stub.fetchJson }), /EACCES/);
  });

  test('a bad rate counts as missing', async () => {
    const root = copyVault();
    const bad: unknown = JSON.parse(JSON.stringify(nbg).replace('"rate":2.766', '"rate":-1'));

    saveRates(root, OLD);

    const { warnings } = await getRates({
      root,
      settings: readSettings(root),
      today,
      fetchJson: counting(() => {
        return bad;
      }).fetchJson,
    });

    assert.equal(warnings.length, 1);
  });

  test('saved rates that lack a code of the settings are stale', async () => {
    const root = copyVault();
    const stub = counting(() => {
      return nbg;
    });

    saveRates(root, { ...OLD, fetchedOn: '2026-12-23', perUnit: { USD: 2.6 } });

    const { rates } = await getRates({ root, settings: readSettings(root), today, fetchJson: stub.fetchJson });

    assert.equal(stub.calls.length, 1);
    assert.equal(rates.perUnit.EUR, 2.766);
  });

  test('saved rates that lack a code of the settings are no fallback', async () => {
    const root = copyVault();
    const stub = counting(() => {
      return '<html>';
    });

    saveRates(root, { ...OLD, perUnit: { USD: 2.6 } });

    await assert.rejects(
      getRates({ root, settings: readSettings(root), today, fetchJson: stub.fetchJson }),
      /allow the network for nbg\.gov\.ge/,
    );
  });

  test('the base currency in the settings needs no rate', async () => {
    const root = copyVault();
    withSettings({ currencies: { ...readSettings(root).currencies, GEL: ['₾'] } }, root);

    const { rates, warnings } = await getRates({
      root,
      settings: readSettings(root),
      today,
      fetchJson: counting(() => {
        return nbg;
      }).fetchJson,
    });

    assert.deepEqual(warnings, []);
    assert.equal(rates.perUnit.USD, 2.5843);
    assert.equal(JSON.parse(readFileSync(join(root, '.budget-planner/rates.json'), 'utf8')).fetchedOn, '2026-12-23');
  });

  test('cacheOnly reads rates.json and never fetches', async () => {
    const root = copyVault();
    const stub = counting(() => {
      return nbg;
    });

    await assert.rejects(
      getRates({ root, settings: readSettings(root), today, fetchJson: stub.fetchJson, cacheOnly: true }),
      /no saved rates/,
    );

    saveRates(root, OLD);

    const { rates } = await getRates({
      root,
      settings: readSettings(root),
      today,
      fetchJson: stub.fetchJson,
      cacheOnly: true,
    });

    assert.deepEqual(rates, OLD);
    assert.equal(stub.calls.length, 0);
  });
});
