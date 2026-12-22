import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import type { FetchJson } from '../models/fetch-json.ts';
import type { Rates } from '../models/rates.ts';
import type { Settings } from '../models/settings.ts';

export type GetRatesOptions = {
  root: string;
  settings: Settings;
  today: Date;
  fetchJson: FetchJson;
  cacheOnly?: boolean;
};

export async function getRates(options: GetRatesOptions): Promise<{ rates: Rates; warnings: string[] }> {
  const { root, settings, today, fetchJson, cacheOnly } = options;
  const file = join(root, '.budget-planner/rates.json');
  const saved = existsSync(file) ? readSaved(file) : undefined;

  if (cacheOnly) {
    if (!saved) {
      throw new Error('no saved rates');
    }

    return { rates: saved, warnings: [] };
  }

  const fetchedOn = localDate(today);
  const codes = Object.keys(settings.currencies).filter((code) => {
    return code !== settings.baseCurrency;
  });
  const usable =
    saved &&
    codes.every((code) => {
      return saved.perUnit[code] !== undefined;
    })
      ? saved
      : undefined;

  if (usable && usable.fetchedOn === fetchedOn) {
    return { rates: usable, warnings: [] };
  }

  try {
    const rates = readAnswer(await fetchJson(NBG_URL), codes, fetchedOn);

    mkdirSync(join(root, '.budget-planner'), { recursive: true });
    writeFileSync(file, `${JSON.stringify(rates, null, 2)}\n`);

    return { rates, warnings: [] };
  } catch {
    if (!usable) {
      throw new Error('no rates: allow the network for nbg.gov.ge, then run again');
    }

    return { rates: usable, warnings: [`NBG did not answer: rates of ${usable.date} from rates.json`] };
  }
}

const NBG_URL = 'https://nbg.gov.ge/gw/api/ct/monetarypolicy/currencies/en/json/';

function localDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${date.getFullYear()}-${month}-${day}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositive(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function readAnswer(answer: unknown, codes: string[], fetchedOn: string): Rates {
  const day = Array.isArray(answer) ? answer[0] : undefined;

  if (!isRecord(day) || typeof day.date !== 'string' || !Array.isArray(day.currencies)) {
    throw new Error('unexpected answer');
  }

  const perUnit: Record<string, number> = {};

  for (const entry of day.currencies) {
    if (isRecord(entry) && typeof entry.code === 'string' && isPositive(entry.rate) && isPositive(entry.quantity)) {
      perUnit[entry.code] = entry.rate / entry.quantity;
    }
  }

  const missing = codes.filter((code) => {
    return perUnit[code] === undefined;
  });

  if (missing.length > 0) {
    throw new Error(`no rate for ${missing.join(', ')}`);
  }

  return { source: 'nbg', base: 'GEL', date: day.date.slice(0, 10), fetchedOn, perUnit };
}

function readSaved(file: string): Rates | undefined {
  try {
    const data: unknown = JSON.parse(readFileSync(file, 'utf8'));

    if (!isRecord(data) || data.source !== 'nbg' || data.base !== 'GEL' || !isRecord(data.perUnit)) {
      return undefined;
    }

    const { date, fetchedOn } = data;

    if (typeof date !== 'string' || typeof fetchedOn !== 'string') {
      return undefined;
    }

    const perUnit: Record<string, number> = {};

    for (const [code, value] of Object.entries(data.perUnit)) {
      if (!isPositive(value)) {
        return undefined;
      }

      perUnit[code] = value;
    }

    return { source: 'nbg', base: 'GEL', date, fetchedOn, perUnit };
  } catch {
    return undefined;
  }
}
