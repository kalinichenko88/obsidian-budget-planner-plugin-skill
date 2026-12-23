import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import { convertAmount } from '../skills/budget-planner/scripts/currency/convert-amount.ts';
import { readCommentAmount } from '../skills/budget-planner/scripts/currency/read-comment-amount.ts';
import type { Rates } from '../skills/budget-planner/scripts/models/rates.ts';

const CURRENCIES = { USD: ['$', 'usd'], EUR: ['€', 'eur', 'euro'] };

const RATES: Rates = {
  source: 'nbg',
  base: 'GEL',
  date: '2026-12-23',
  fetchedOn: '2026-12-23',
  perUnit: { USD: 2.5843, EUR: 2.766, JPY: 1.7 / 100 },
};

describe('readCommentAmount', () => {
  const amounts: [string, number, string][] = [
    ['$50', 50, 'USD'],
    ['50$', 50, 'USD'],
    ['$640 ✅', 640, 'USD'],
    ['12.5 usd', 12.5, 'USD'],
    ['€120', 120, 'EUR'],
    ['120 euro', 120, 'EUR'],
    ['120 EURO rest', 120, 'EUR'],
    ['900 euro', 900, 'EUR'],
    ['  $7', 7, 'USD'],
    ['euro 120', 120, 'EUR'],
    ['euro120', 120, 'EUR'],
  ];

  for (const [comment, amount, code] of amounts) {
    test(`reads "${comment}"`, () => {
      assert.deepEqual(readCommentAmount(comment, CURRENCIES), { kind: 'amount', amount, code });
    });
  }

  for (const comment of ['$1,500', '$1 500', '1 500 euro', '1,500$']) {
    test(`"${comment}" is ambiguous`, () => {
      assert.deepEqual(readCommentAmount(comment, CURRENCIES), { kind: 'ambiguous' });
    });
  }

  for (const comment of ['maybe $40 later', 'eur: 300 + 200', '120 euros', '2 3 things', '10, 20', '']) {
    test(`"${comment}" has no amount`, () => {
      assert.deepEqual(readCommentAmount(comment, CURRENCIES), { kind: 'none' });
    });
  }
});

describe('convertAmount', () => {
  test('rounds the converted amount', () => {
    assert.equal(convertAmount(500, 'USD', RATES), 1292);
    assert.equal(convertAmount(120, 'EUR', RATES), 332);
    assert.equal(convertAmount(100, 'JPY', RATES), 2);
  });

  test('rounds the base currency without a rate', () => {
    assert.equal(convertAmount(16.6, 'GEL', RATES), 17);
  });

  test('throws for a code without a rate', () => {
    assert.throws(() => {
      return convertAmount(1, 'CHF', RATES);
    }, /no rate for CHF/);
  });
});
