import { parseArgs } from 'node:util';

import { runConvert } from './commands/convert.ts';
import { buildPlan } from './commands/plan.ts';
import { runSummary } from './commands/summary.ts';
import { runWrite } from './commands/write.ts';
import { fetchJson } from './currency/fetch-json.ts';
import { checkMonth } from './months/check-month.ts';
import { parseMonthArgument } from './months/parse-month-argument.ts';
import { openVault } from './vault/open-vault.ts';
import { readSettings } from './vault/read-settings.ts';

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    strict: true,
    options: {
      vault: { type: 'string' },
      month: { type: 'string' },
      expect: { type: 'string' },
      income: { type: 'string' },
      'income-currency': { type: 'string' },
      drop: { type: 'string', multiple: true },
      add: { type: 'string', multiple: true },
      replace: { type: 'boolean' },
    },
  });
  const [command, ...rest] = positionals;
  const root = openVault(values.vault ?? process.cwd());
  const today = new Date();
  const context = { root, settings: readSettings(root), today, fetchJson };
  const result = await run();

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);

  async function run(): Promise<unknown> {
    if (command === 'plan') {
      return buildPlan(context, parseMonthArgument(values.month, today));
    }

    if (command === 'summary') {
      return runSummary(context, values.month ? checkMonth(values.month) : parseMonthArgument(undefined, today));
    }

    if (command === 'convert') {
      const [amount, code] = rest;

      if (amount === undefined || code === undefined || rest.length > 2) {
        throw new Error('convert: usage is convert <amount> <code>');
      }

      return runConvert(context, Number(amount), code);
    }

    if (command === 'write') {
      const { expect, income } = values;

      if (expect === undefined) {
        throw new Error('write: --expect is required');
      }

      if (income === undefined) {
        throw new Error('write: --income is required');
      }

      return runWrite(context, {
        month: parseMonthArgument(values.month, today),
        expect,
        income: income.trim() === '' ? Number.NaN : Number(income),
        incomeCurrency: values['income-currency'] ?? context.settings.baseCurrency,
        drop: values.drop ?? [],
        add: values.add ?? [],
        replace: values.replace ?? false,
      });
    }

    throw new Error(`unknown command: ${command ?? '(none)'}`);
  }
}

if (process.argv[1] === import.meta.filename) {
  main().catch((error: unknown) => {
    process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  });
}
