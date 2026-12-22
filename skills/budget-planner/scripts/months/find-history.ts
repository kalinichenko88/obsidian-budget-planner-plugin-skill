import { existsSync, readFileSync } from 'node:fs';

import type { MonthNote } from '../models/month-note.ts';
import type { Settings } from '../models/settings.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { addMonths } from './add-months.ts';
import { findMainBlock } from './find-main-block.ts';
import { monthNotePath } from './month-note-path.ts';

const LOOK_BACK = 24;
const EARLIER = 3;

export function findHistory(
  root: string,
  settings: Settings,
  target: string,
): { source: MonthNote; earlier: MonthNote[] } {
  const source = findNotes(root, settings, target, 1)[0];

  if (!source) {
    throw new Error(`no month with a budget in the ${LOOK_BACK} months before ${target}`);
  }

  return { source, earlier: findNotes(root, settings, source.month, EARLIER) };
}

// The latest `limit` notes before `before`, within the look-back, whose main block has a row.
function findNotes(root: string, settings: Settings, before: string, limit: number): MonthNote[] {
  const notes: MonthNote[] = [];

  for (let back = 1; back <= LOOK_BACK && notes.length < limit; back += 1) {
    const note = readNote(root, settings, addMonths(before, -back));

    if (note) {
      notes.push(note);
    }
  }

  return notes;
}

function readNote(root: string, settings: Settings, month: string): MonthNote | null {
  const path = monthNotePath(root, settings, month);

  if (!existsSync(path)) {
    return null;
  }

  const text = readFileSync(path, 'utf8');
  const block = findMainBlock(text);

  if (!block) {
    return null;
  }

  const budget = parseBudget(block.code);
  const hasRow = [...budget.rows.values()].some((list) => {
    return list.length > 0;
  });

  return hasRow ? { month, path, text, block, budget } : null;
}
