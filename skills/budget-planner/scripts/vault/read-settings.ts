import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';

import type { Settings } from '../models/settings.ts';

export function readSettings(root: string): Settings {
  const file = join(root, '.budget-planner/settings.json');

  if (!existsSync(file)) {
    throw new Error(`no settings: ${file}`);
  }

  const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const top = object(data, 'settings');
  const monthNote = inside(root, text(top.monthNote, 'monthNote'), 'monthNote');

  for (const token of ['{YYYY}', '{MM}']) {
    if (!monthNote.includes(token)) {
      throw new Error(`monthNote: must hold ${token}, got "${monthNote}"`);
    }
  }

  const baseCurrency = code(top.baseCurrency, 'baseCurrency');
  const rates = object(top.rates, 'rates');

  if (rates.source !== 'nbg') {
    throw new Error(`rates.source: must be "nbg", got ${JSON.stringify(rates.source)}`);
  }

  if (baseCurrency !== 'GEL') {
    throw new Error(`baseCurrency: must be "GEL" for the source nbg, got "${baseCurrency}"`);
  }

  const currencies: Record<string, string[]> = {};

  for (const [key, marks] of Object.entries(object(top.currencies, 'currencies'))) {
    const path = `currencies.${key}`;

    code(key, path);

    const valid =
      Array.isArray(marks) &&
      marks.every((mark) => {
        return typeof mark === 'string' && mark !== '';
      });

    if (!valid) {
      throw new Error(`${path}: must be a list of non-empty strings, got ${JSON.stringify(marks)}`);
    }

    currencies[key] = marks;
  }

  const notes = object(top.notes, 'notes');

  return {
    monthNote,
    baseCurrency,
    currencies,
    rates: { source: 'nbg' },
    income: { property: text(object(top.income, 'income').property, 'income.property') },
    notes: { goals: noteList(root, notes.goals, 'notes.goals'), debts: noteList(root, notes.debts, 'notes.debts') },
  };
}

function object(value: unknown, path: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${path}: must be an object, got ${JSON.stringify(value)}`);
  }

  return Object.fromEntries(Object.entries(value));
}

function text(value: unknown, path: string): string {
  if (typeof value !== 'string' || value === '') {
    throw new Error(`${path}: must be a non-empty string, got ${JSON.stringify(value)}`);
  }

  return value;
}

function code(value: unknown, path: string): string {
  const result = text(value, path);

  if (!/^[A-Z]{3}$/.test(result)) {
    throw new Error(`${path}: must be a code of 3 capital letters, got "${result}"`);
  }

  return result;
}

function inside(root: string, path: string, key: string): string {
  const rel = relative(resolve(root), resolve(root, path));

  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error(`${key}: must stay inside the vault, got "${path}"`);
  }

  return path;
}

function noteList(root: string, value: unknown, path: string): string[] {
  if (!Array.isArray(value)) {
    throw new Error(`${path}: must be a list, got ${JSON.stringify(value)}`);
  }

  return value.map((item: unknown) => {
    return inside(root, text(item, path), path);
  });
}
