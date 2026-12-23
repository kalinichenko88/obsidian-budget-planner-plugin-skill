import type { MonthNote } from '../models/month-note.ts';
import type { Settings } from '../models/settings.ts';
import { parseBudget } from '../plugin/parse-budget.ts';
import { addMonths } from './add-months.ts';
import { readMonthNote } from './read-month-note.ts';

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

const LOOK_BACK = 24;
const EARLIER = 3;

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
  const { path, text, block } = readMonthNote(root, settings, month);

  if (text === null || block === null) {
    return null;
  }

  const budget = parseBudget(block.code);
  const hasRow = [...budget.rows.values()].some((list) => {
    return list.length > 0;
  });

  return hasRow ? { month, path, text, block, budget } : null;
}
