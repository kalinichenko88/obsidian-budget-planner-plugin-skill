import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import { getRates } from '../skills/budget-planner/scripts/currency/get-rates.ts';
import type { FetchJson } from '../skills/budget-planner/scripts/models/fetch-json.ts';
import type { Rates } from '../skills/budget-planner/scripts/models/rates.ts';
import { readSettings } from '../skills/budget-planner/scripts/vault/read-settings.ts';
import { copyVault } from './helpers/copy-vault.ts';

const NBG: unknown = JSON.parse(readFileSync(new URL('fixtures/nbg.json', import.meta.url), 'utf8'));
const TODAY = new Date(2026, 11, 23, 12);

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
  const copy: unknown = JSON.parse(JSON.stringify(NBG));

  if (!Array.isArray(copy)) {
    throw new Error('fixture is not a list');
  }

  copy[0].currencies = copy[0].currencies.filter((entry: { code: string }) => {
    return entry.code !== 'EUR';
  });

  return copy;
}

describe('getRates', () => {
  test('fetches once, reads the answer and saves rates.json', async () => {
    const root = copyVault();
    const stub = counting(() => NBG);
    const settings = readSettings(root);
    const { rates, warnings } = await getRates({ root, settings, today: TODAY, fetchJson: stub.fetchJson });

    assert.equal(rates.perUnit.USD, 2.5843);
    assert.equal(rates.perUnit.JPY, 1.7 / 100);
    assert.equal(rates.date, '2026-12-23');
    assert.equal(rates.fetchedOn, '2026-12-23');
    assert.deepEqual(warnings, []);
    assert.deepEqual(stub.calls, ['https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/']);

    const saved = readFileSync(join(root, '.budget-planner/rates.json'), 'utf8');

    assert.deepEqual(JSON.parse(saved), rates);
    assert.match(saved, /\n  "source"/);

    await getRates({ root, settings, today: TODAY, fetchJson: stub.fetchJson });

    assert.equal(stub.calls.length, 1);
  });

  const failures: [string, () => unknown][] = [
    [
      'a thrown fetch',
      () => {
        throw new Error('offline');
      },
    ],
    ['an html answer', () => '<html>'],
    ['an empty list', () => []],
    ['no entry for a code', withoutEur],
  ];

  for (const [name, answer] of failures) {
    test(`${name} falls back to rates.json`, async () => {
      const root = copyVault();

      saveRates(root, OLD);

      const { rates, warnings } = await getRates({
        root,
        settings: readSettings(root),
        today: TODAY,
        fetchJson: counting(answer).fetchJson,
      });

      assert.deepEqual(rates, OLD);
      assert.deepEqual(warnings, ['NBG did not answer: rates of 2026-12-20 from rates.json']);
    });

    test(`${name} with no rates.json throws`, async () => {
      const root = copyVault();

      await assert.rejects(
        getRates({ root, settings: readSettings(root), today: TODAY, fetchJson: counting(answer).fetchJson }),
        /allow the network for nbg\.gov\.ge/,
      );
    });
  }

  test('a bad rate counts as missing', async () => {
    const root = copyVault();
    const bad: unknown = JSON.parse(JSON.stringify(NBG).replace('"rate":2.766', '"rate":-1'));

    saveRates(root, OLD);

    const { warnings } = await getRates({
      root,
      settings: readSettings(root),
      today: TODAY,
      fetchJson: counting(() => bad).fetchJson,
    });

    assert.equal(warnings.length, 1);
  });

  test('saved rates that lack a code of the settings are stale', async () => {
    const root = copyVault();
    const stub = counting(() => NBG);

    saveRates(root, { ...OLD, fetchedOn: '2026-12-23', perUnit: { USD: 2.6 } });

    const { rates } = await getRates({ root, settings: readSettings(root), today: TODAY, fetchJson: stub.fetchJson });

    assert.equal(stub.calls.length, 1);
    assert.equal(rates.perUnit.EUR, 2.766);
  });

  test('saved rates that lack a code of the settings are no fallback', async () => {
    const root = copyVault();

    saveRates(root, { ...OLD, perUnit: { USD: 2.6 } });

    await assert.rejects(
      getRates({ root, settings: readSettings(root), today: TODAY, fetchJson: counting(() => '<html>').fetchJson }),
      /allow the network for nbg\.gov\.ge/,
    );
  });

  test('the base currency in the settings needs no rate', async () => {
    const root = copyVault();
    const file = join(root, '.budget-planner/settings.json');
    const settings: unknown = JSON.parse(readFileSync(file, 'utf8'));

    assert.ok(typeof settings === 'object' && settings !== null && 'currencies' in settings);
    Object.assign(settings.currencies as object, { GEL: ['₾'] });
    writeFileSync(file, JSON.stringify(settings));

    const { rates, warnings } = await getRates({
      root,
      settings: readSettings(root),
      today: TODAY,
      fetchJson: counting(() => NBG).fetchJson,
    });

    assert.deepEqual(warnings, []);
    assert.equal(rates.perUnit.USD, 2.5843);
    assert.equal(JSON.parse(readFileSync(join(root, '.budget-planner/rates.json'), 'utf8')).fetchedOn, '2026-12-23');
  });

  test('cacheOnly reads rates.json and never fetches', async () => {
    const root = copyVault();
    const stub = counting(() => NBG);

    await assert.rejects(
      getRates({ root, settings: readSettings(root), today: TODAY, fetchJson: stub.fetchJson, cacheOnly: true }),
      /no saved rates/,
    );

    saveRates(root, OLD);

    const { rates } = await getRates({
      root,
      settings: readSettings(root),
      today: TODAY,
      fetchJson: stub.fetchJson,
      cacheOnly: true,
    });

    assert.deepEqual(rates, OLD);
    assert.equal(stub.calls.length, 0);
  });
});
