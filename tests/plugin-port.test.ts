import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import type { ParsedBudget, ParsedRow } from '../skills/budget-planner/scripts/models/parsed-budget.ts';
import { budgetBlockRegex } from '../skills/budget-planner/scripts/plugin/block-regex.ts';
import { formatBudget } from '../skills/budget-planner/scripts/plugin/format-budget.ts';
import { formatMoney } from '../skills/budget-planner/scripts/plugin/format-money.ts';
import {
  NO_CATEGORY_ID,
  NO_CATEGORY_NAME,
  parseBudget,
} from '../skills/budget-planner/scripts/plugin/parse-budget.ts';
import { escapeCell, splitRowCells } from '../skills/budget-planner/scripts/plugin/split-row-cells.ts';

function row(name: string, amount: number, comment = '', checked = false): ParsedRow {
  return { id: name, checked, name, amount, rawAmount: String(amount), comment };
}

function budget(categories: [string, string][], rows: [string, ParsedRow[]][] = []): ParsedBudget {
  return { categories: new Map(categories), rows: new Map(rows) };
}

function withoutId({ id: _id, ...rest }: ParsedRow) {
  return rest;
}

describe('parseBudget', () => {
  test('should parse empty code', () => {
    const result = parseBudget('');

    assert.equal(result.categories.size, 0);
    assert.equal(result.rows.size, 0);
  });

  test('should parse code with categories only', () => {
    const result = parseBudget('Income:\nExpenses:');
    const categoryIds = [...result.categories.keys()];

    assert.equal(result.categories.size, 2);
    assert.equal(result.categories.get(categoryIds[0]), 'Income');
    assert.equal(result.categories.get(categoryIds[1]), 'Expenses');
    assert.equal(result.rows.size, 0);
  });

  test('should parse code with categories and rows', () => {
    const result = parseBudget('Income:\n\tSalary | 5000 | Monthly\nExpenses:\n\tRent | 1500 | Housing');
    const categoryIds = [...result.categories.keys()];

    assert.equal(result.categories.size, 2);
    assert.equal(result.rows.size, 2);

    const incomeRows = result.rows.get(categoryIds[0])!;
    assert.equal(incomeRows.length, 1);
    assert.deepEqual(withoutId(incomeRows[0]), {
      checked: false,
      name: 'Salary',
      amount: 5000,
      rawAmount: '5000',
      comment: 'Monthly',
    });

    const expenseRows = result.rows.get(categoryIds[1])!;
    assert.equal(expenseRows.length, 1);
    assert.deepEqual(withoutId(expenseRows[0]), {
      checked: false,
      name: 'Rent',
      amount: 1500,
      rawAmount: '1500',
      comment: 'Housing',
    });
  });

  test('should parse checkbox rows correctly', () => {
    const result = parseBudget(
      'Shopping:\n\t[x] | Groceries | 120.50 | Weekly\n\t[ ] | Electronics | 500 | As needed',
    );
    const categoryId = result.categories.keys().next().value!;

    assert.equal(typeof categoryId, 'string');
    assert.equal(result.categories.size, 1);

    const rows = result.rows.get(categoryId)!;
    assert.equal(rows.length, 2);
    assert.equal(rows[0].checked, true);
    assert.equal(rows[0].name, 'Groceries');
    assert.equal(rows[0].amount, 120.5);
    assert.equal(rows[1].checked, false);
    assert.equal(rows[1].name, 'Electronics');
    assert.equal(rows[1].amount, 500);
  });

  test('should handle amount parsing correctly', () => {
    const result = parseBudget('Finances:\n\tSavings | $1,234.56 | Account\n\tDebt | -500.75€ | Credit card');
    const rows = result.rows.get(result.categories.keys().next().value!)!;

    assert.equal(rows.length, 2);
    assert.equal(rows[0].amount, 1234.56);
    assert.equal(rows[1].amount, -500.75);
  });

  test('should ignore empty lines', () => {
    const result = parseBudget('Category 1:\n\tItem 1 | 100\n\n\nCategory 2:\n\n\tItem 2 | 200\n');

    assert.equal(result.categories.size, 2);
    assert.equal(result.rows.size, 2);
  });

  test('should handle rows without catgories', () => {
    const result = parseBudget('Salary | 5000 | Monthly\nRent | 1500 | Housing');

    assert.equal(result.categories.size, 1);
    assert.equal(result.categories.get(NO_CATEGORY_ID), NO_CATEGORY_NAME);
    assert.equal(result.rows.get(NO_CATEGORY_ID)!.length, 2);
  });

  test('should skip lines without pipe separator', () => {
    const result = parseBudget(
      'Income:\n\tSalary | 5000 | Monthly\nsome random text\nanother line\n\tRent | 1500',
    );
    const rows = result.rows.get(result.categories.keys().next().value!)!;

    assert.equal(rows.length, 2);
    assert.equal(rows[0].name, 'Salary');
    assert.equal(rows[1].name, 'Rent');
  });

  test('should not create phantom rows from plain text', () => {
    const result = parseBudget('Notes about budget\nIncome:\n\tSalary | 5000');

    assert.equal(result.categories.size, 1);
    assert.equal(result.rows.size, 1);

    const rows = result.rows.get(result.categories.keys().next().value!)!;
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, 'Salary');
  });

  test('should parse code with Windows-style CRLF line endings', () => {
    const result = parseBudget('Income:\r\n\t[ ] | Salary | 5000\r\nExpenses:\r\n\t[ ] | Rent | 1500');
    const categoryIds = [...result.categories.keys()];

    assert.equal(result.categories.size, 2);
    assert.equal(result.categories.get(categoryIds[0]), 'Income');
    assert.equal(result.categories.get(categoryIds[1]), 'Expenses');

    const incomeRows = result.rows.get(categoryIds[0])!;
    assert.equal(incomeRows.length, 1);
    assert.equal(incomeRows[0].name, 'Salary');
    assert.equal(incomeRows[0].amount, 5000);

    const expenseRows = result.rows.get(categoryIds[1])!;
    assert.equal(expenseRows.length, 1);
    assert.equal(expenseRows[0].name, 'Rent');
  });

  test('keeps the raw amount cell', () => {
    const { rows } = parseBudget('A:\n\t[ ] | Rent | 1 500,50');
    const [first] = [...rows.values()][0];

    assert.equal(first.amount, 150050);
    assert.equal(first.rawAmount, '1 500,50');
  });

  test('keeps two categories with one name apart', () => {
    const { categories } = parseBudget('A:\n\t[ ] | x | 1\nA:\n\t[ ] | y | 2');

    assert.equal(categories.size, 2);
  });

  test('keeps the plugin behaviour of #57', () => {
    const parsed = parseBudget('\t[ ] | A | 1\nX:\n\t[ ] | B | 2');

    assert.equal(parsed.rows.get(NO_CATEGORY_ID)?.length, 1);
    assert.ok(!formatBudget(parsed).includes('| A'));
  });

  test('keeps the plugin behaviour of #58', () => {
    assert.ok(formatBudget(parseBudget('\t[ ] | A | 1')).includes('no-category-name:'));
  });
});

describe('formatBudget', () => {
  test('should format empty table store values', () => {
    assert.equal(formatBudget(budget([])), '```budget\n```');
  });

  test('should format table with categories only', () => {
    const result = formatBudget(budget([['cat1', 'Income'], ['cat2', 'Expenses']]));

    assert.equal(result, '```budget\nIncome:\nExpenses:\n```');
  });

  test('should format table with categories and rows', () => {
    const result = formatBudget(
      budget(
        [['cat1', 'Income'], ['cat2', 'Expenses']],
        [
          ['cat1', [row('Salary', 5000, 'Monthly'), row('Bonus', 1000, 'Quarterly', true)]],
          ['cat2', [row('Rent', 1500, 'Housing')]],
        ],
      ),
    );

    assert.equal(
      result,
      `\`\`\`budget
Income:
\t[ ] | Salary | 5000 | Monthly
\t[x] | Bonus  | 1000 | Quarterly
Expenses:
\t[ ] | Rent   | 1500 | Housing
\`\`\``,
    );
  });

  test('should handle empty rows arrays', () => {
    const result = formatBudget(
      budget([['cat1', 'Income'], ['cat2', 'Expenses']], [['cat1', []], ['cat2', []]]),
    );

    assert.equal(result, '```budget\nIncome:\nExpenses:\n```');
  });

  test('should handle missing rows for categories', () => {
    const result = formatBudget(
      budget([['cat1', 'Income'], ['cat2', 'Expenses']], [['cat1', [row('Salary', 5000, 'Monthly')]]]),
    );

    assert.equal(result, '```budget\nIncome:\n\t[ ] | Salary | 5000 | Monthly\nExpenses:\n```');
  });

  test('should align columns properly with different lengths', () => {
    const result = formatBudget(
      budget(
        [['cat1', 'Income']],
        [
          [
            'cat1',
            [
              row('Short', 100, 'Test'),
              row('Very Long Name That Exceeds Others', 999_999, 'Long Comment', true),
              row('Medium', 5000),
            ],
          ],
        ],
      ),
    );

    assert.equal(
      result,
      `\`\`\`budget
Income:
\t[ ] | Short                              | 100    | Test
\t[x] | Very Long Name That Exceeds Others | 999999 | Long Comment
\t[ ] | Medium                             | 5000
\`\`\``,
    );
  });

  for (const [amount, text] of [
    [0, '0'],
    [3.5, '3.5'],
    [-1500, '-1500'],
  ] as const) {
    test(`writes the amount ${text} as it is`, () => {
      const result = formatBudget(budget([['cat1', 'Test']], [['cat1', [row('Item', amount, 'Note')]]]));

      assert.equal(result, `\`\`\`budget\nTest:\n\t[ ] | Item | ${text} | Note\n\`\`\``);
    });
  }

  test('keeps a row with an empty name', () => {
    const result = formatBudget(
      budget(
        [['cat1', 'Test']],
        [['cat1', [row('', 100, 'Empty name'), row('Valid Row', 200, 'Valid', true)]]],
      ),
    );

    assert.equal(
      result,
      `\`\`\`budget
Test:
\t[ ] |           | 100 | Empty name
\t[x] | Valid Row | 200 | Valid
\`\`\``,
    );
  });

  test('should keep rows with empty name and zero amount (amount formats as "0")', () => {
    const result = formatBudget(
      budget([['cat1', 'Test']], [['cat1', [row('', 0), row('Keep', 500)]]]),
    );

    assert.equal(result, '```budget\nTest:\n\t[ ] |      | 0\n\t[ ] | Keep | 500\n```');
  });

  describe('round-trip: category names with colons', () => {
    test('should not produce double colons for category name ending with colon', () => {
      const result = formatBudget(budget([['cat1', 'Time:']], [['cat1', []]]));

      assert.ok(!result.includes('::'));
      assert.ok(result.includes('Time:'));
    });

    test('should preserve category name with colon in the middle', () => {
      const result = formatBudget(budget([['cat1', 'Food: Weekly']], [['cat1', []]]));

      assert.ok(result.includes('Food: Weekly:'));
      assert.ok(!result.includes('Food: Weekly::'));
    });
  });

  describe('markdown comments', () => {
    test('should round-trip an aliased wikilink', () => {
      const result = formatBudget(parseBudget('Trip:\n\t[x] | Hotel | 1500 | [[Trip/Rome|Rome]]'));

      assert.equal(result, '```budget\nTrip:\n\t[x] | Hotel | 1500 | [[Trip/Rome|Rome]]\n```');
    });

    test('should round-trip a comment with several pipes', () => {
      const result = formatBudget(parseBudget('Trip:\n\t[ ] | Flight | 300 | a | b | c'));

      assert.equal(result, '```budget\nTrip:\n\t[ ] | Flight | 300 | a | b | c\n```');
    });

    test('should not pad columns based on comment length', () => {
      const result = formatBudget(parseBudget('Trip:\n\t[x] | A | 1 | [[very/long/note/path|x]]\n\t[ ] | BB | 22'));

      assert.equal(
        result,
        '```budget\nTrip:\n\t[x] | A  | 1  | [[very/long/note/path|x]]\n\t[ ] | BB | 22\n```',
      );
    });
  });

  describe('pipes in the name column', () => {
    const tripWith = (name: string): ParsedBudget => {
      return budget([['c1', 'Trip']], [['c1', [row(name, 1500, '', true)]]]);
    };

    test('should escape a pipe typed into the name', () => {
      const result = formatBudget(tripWith('[[Trip/Rome|Rome]]'));

      assert.equal(result, '```budget\nTrip:\n\t[x] | [[Trip/Rome\\|Rome]] | 1500\n```');
    });

    test('should round-trip the name and keep the amount intact', () => {
      const once = formatBudget(tripWith('[[Trip/Rome|Rome]]'));
      const inner = once.replace(/^```budget\n/, '').replace(/\n```$/, '');
      const parsed = parseBudget(inner);
      const [first] = [...parsed.rows.values()][0];

      assert.equal(first.name, '[[Trip/Rome|Rome]]');
      assert.equal(first.amount, 1500);
      assert.equal(formatBudget(parsed), once);
    });
  });
});

describe('budgetBlockRegex', () => {
  function matchAll(input: string): { full: string; inner: string }[] {
    const regex = budgetBlockRegex();
    const matches: { full: string; inner: string }[] = [];
    let m: RegExpExecArray | null;

    while ((m = regex.exec(input)) !== null) {
      matches.push({ full: m[0], inner: m[1] });
    }

    return matches;
  }

  test('should match a normal budget block', () => {
    const matches = matchAll('```budget\nIncome:\n\tSalary | 5000 | Monthly\n```');

    assert.equal(matches.length, 1);
    assert.equal(matches[0].inner, 'Income:\n\tSalary | 5000 | Monthly\n');
  });

  test('should match an empty budget block', () => {
    const matches = matchAll('```budget\n```');

    assert.equal(matches.length, 1);
    assert.equal(matches[0].inner, '');
  });

  test('should not prematurely close on ``` inside comment', () => {
    const matches = matchAll('```budget\nExpenses:\n\tRent | 1500 | see ```config``` for details\n```');

    assert.equal(matches.length, 1);
    assert.ok(matches[0].inner.includes('see ```config``` for details'));
  });

  test('should match multiple budget blocks independently', () => {
    const input = [
      '```budget\nIncome:\n\tSalary | 5000\n```',
      '',
      'Some text between blocks',
      '',
      '```budget\nExpenses:\n\tRent | 1500\n```',
    ].join('\n');
    const matches = matchAll(input);

    assert.equal(matches.length, 2);
    assert.ok(matches[0].inner.includes('Salary'));
    assert.ok(matches[1].inner.includes('Rent'));
  });

  test('should not match ``` that is not at the start of a line', () => {
    const matches = matchAll('```budget\nIncome:\n\tSalary | 5000\nsome text ``` more text\n```');

    assert.equal(matches.length, 1);
    assert.ok(matches[0].inner.includes('some text ``` more text'));
  });

  test('should handle block surrounded by other markdown', () => {
    const input = ['# My Budget', '', '```budget', 'Income:', '\tSalary | 5000', '```', '', 'End of document'].join('\n');
    const matches = matchAll(input);

    assert.equal(matches.length, 1);
    assert.equal(matches[0].inner, 'Income:\n\tSalary | 5000\n');
  });

  test('a regex from budgetBlockRegex starts at index 0', () => {
    const first = budgetBlockRegex();
    first.exec('```budget\nA:\n```\n');

    assert.equal(budgetBlockRegex().lastIndex, 0);
  });
});

describe('splitRowCells', () => {
  test('should split a row with a checkbox', () => {
    assert.deepEqual(splitRowCells('\t[x] | Hotel | 1500 | Booked'), {
      checkbox: '[x]',
      name: 'Hotel',
      amount: '1500',
      comment: 'Booked',
    });
  });

  test('should split a row without a checkbox', () => {
    assert.deepEqual(splitRowCells('\tHotel | 1500 | Booked'), {
      checkbox: '',
      name: 'Hotel',
      amount: '1500',
      comment: 'Booked',
    });
  });

  test('should keep a pipe inside the comment', () => {
    assert.equal(splitRowCells('\t[x] | Hotel | 1500 | [[Trip/Rome|Rome]]').comment, '[[Trip/Rome|Rome]]');
  });

  test('should keep several pipes inside the comment', () => {
    assert.equal(splitRowCells('\t[ ] | A | 1 | a | b | c').comment, 'a | b | c');
  });

  test('should preserve inner whitespace of the comment', () => {
    assert.equal(splitRowCells('\t[ ] | A | 1 |   [[Note | alias]]  ').comment, '[[Note | alias]]');
  });

  test('should return empty strings for missing trailing cells', () => {
    assert.deepEqual(splitRowCells('\t[ ] | A'), { checkbox: '[ ]', name: 'A', amount: '', comment: '' });
  });

  test('should accept every checkbox spelling the parser accepted', () => {
    assert.equal(splitRowCells('\t[] | A | 1').checkbox, '[]');
    assert.equal(splitRowCells('\t[X] | A | 1').checkbox, '[X]');
  });

  test('should treat a non-checkbox first cell as the name', () => {
    assert.deepEqual(splitRowCells('\t[maybe] | 1 | c'), {
      checkbox: '',
      name: '[maybe]',
      amount: '1',
      comment: 'c',
    });
  });

  test('should read an escaped pipe as part of the name, not a column break', () => {
    assert.deepEqual(splitRowCells(String.raw`	[x] | [[Trip/Rome\|Rome]] | 1500`), {
      checkbox: '[x]',
      name: '[[Trip/Rome|Rome]]',
      amount: '1500',
      comment: '',
    });
  });

  test('should still split on an unescaped pipe', () => {
    assert.notEqual(splitRowCells('\t[x] | [[Trip/Rome|Rome]] | 1500').amount, '1500');
  });

  test('escapeCell escapes only pipes', () => {
    assert.equal(escapeCell('[[Trip/Rome|Rome]]'), String.raw`[[Trip/Rome\|Rome]]`);
    assert.equal(escapeCell('plain name'), 'plain name');
  });
});

test('formatMoney matches the plugin', () => {
  assert.equal(formatMoney(29.229999999999997), '29.23');
  assert.equal(formatMoney(12345), '12,345');
});
